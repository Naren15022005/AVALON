import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, TradeSide, TradeStatus } from "@avalon/db";
import type { TradeDto, TradeItemDto } from "@avalon/types";
import { PrismaService } from "../common/prisma/prisma.service";
import { RewardsService } from "../rewards/rewards.service";
import { TradeExpiryQueue } from "./trade-expiry.queue";
import { CreateTradeDto } from "./dto/create-trade.dto";

/** Validez de una propuesta antes de expirar (24 h). */
const TRADE_TTL_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class TradingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly expiryQueue: TradeExpiryQueue,
    private readonly rewards: RewardsService,
  ) {}

  /**
   * Crea una propuesta y bloquea (escrow) las estampillas de AMBOS lados.
   * Mientras isLocked = true, esas estampillas no pueden listarse ni entrar
   * en otro trade.
   */
  async create(proposerId: string, dto: CreateTradeDto): Promise<TradeDto> {
    if (dto.receiverId === proposerId) {
      throw new BadRequestException("No puedes intercambiar contigo mismo");
    }
    const receiver = await this.prisma.user.findUnique({
      where: { id: dto.receiverId },
    });
    if (!receiver) throw new NotFoundException("Receptor no encontrado");

    // Validar propiedad y que no estén bloqueadas.
    await this.assertOwnedAndFree(dto.proposerStickerIds, proposerId);
    await this.assertOwnedAndFree(dto.receiverStickerIds, dto.receiverId);

    const expiresAt = new Date(Date.now() + TRADE_TTL_MS);

    const allIds = [...dto.proposerStickerIds, ...dto.receiverStickerIds];

    const trade = await this.prisma.$transaction(async (tx) => {
      // Bloqueo atómico (escrow): solo cambia las que estén libres. Si el conteo
      // no coincide, alguna fue tomada por otra operación concurrente → abortar.
      const locked = await tx.userSticker.updateMany({
        where: { id: { in: allIds }, isLocked: false },
        data: { isLocked: true },
      });
      if (locked.count !== allIds.length) {
        throw new BadRequestException(
          "Alguna estampilla acaba de bloquearse en otra operación",
        );
      }

      return tx.trade.create({
        data: {
          proposerId,
          receiverId: dto.receiverId,
          status: TradeStatus.PENDING,
          expiresAt,
          items: {
            create: [
              ...dto.proposerStickerIds.map((id) => ({
                userStickerId: id,
                side: TradeSide.PROPOSER,
              })),
              ...dto.receiverStickerIds.map((id) => ({
                userStickerId: id,
                side: TradeSide.RECEIVER,
              })),
            ],
          },
        },
      });
    });

    // Programar expiración automática (fuera de la transacción de BD).
    await this.expiryQueue.schedule(trade.id, expiresAt);

    return this.getById(trade.id, proposerId);
  }

  /**
   * El receptor acepta: se intercambia el ownership de cada estampilla y se
   * desbloquean, todo en una transacción. Nadie pierde nada si algo falla.
   */
  async accept(tradeId: string, userId: string): Promise<TradeDto> {
    const trade = await this.loadPending(tradeId);
    if (trade.receiverId !== userId) {
      throw new ForbiddenException("Solo el receptor puede aceptar");
    }

    await this.prisma.$transaction(async (tx) => {
      for (const item of trade.items) {
        // PROPOSER ofrece → pasa al receptor; RECEIVER ofrece → pasa al proponente.
        const newOwnerId =
          item.side === TradeSide.PROPOSER
            ? trade.receiverId
            : trade.proposerId;
        await tx.userSticker.update({
          where: { id: item.userStickerId },
          data: { userId: newOwnerId, isLocked: false },
        });
      }
      await tx.trade.update({
        where: { id: tradeId },
        data: { status: TradeStatus.ACCEPTED },
      });

      // Tras el swap, ambos pueden haber completado álbumes → comprobar bono.
      const stickers = await tx.userSticker.findMany({
        where: { id: { in: trade.items.map((i) => i.userStickerId) } },
        select: { sticker: { select: { albumId: true } } },
      });
      const albumIds = [...new Set(stickers.map((s) => s.sticker.albumId))];
      for (const albumId of albumIds) {
        await this.rewards.checkAlbumCompletion(tx, trade.proposerId, albumId);
        await this.rewards.checkAlbumCompletion(tx, trade.receiverId, albumId);
      }
    });

    return this.getById(tradeId, userId);
  }

  /** El receptor rechaza: se desbloquea sin cambios de propiedad. */
  async reject(tradeId: string, userId: string): Promise<TradeDto> {
    const trade = await this.loadPending(tradeId);
    if (trade.receiverId !== userId) {
      throw new ForbiddenException("Solo el receptor puede rechazar");
    }
    await this.unlockAndSetStatus(trade, TradeStatus.REJECTED);
    return this.getById(tradeId, userId);
  }

  /** El proponente cancela: se desbloquea sin cambios. */
  async cancel(tradeId: string, userId: string): Promise<TradeDto> {
    const trade = await this.loadPending(tradeId);
    if (trade.proposerId !== userId) {
      throw new ForbiddenException("Solo el proponente puede cancelar");
    }
    await this.unlockAndSetStatus(trade, TradeStatus.CANCELLED);
    return this.getById(tradeId, userId);
  }

  /**
   * Expira un trade PENDING (lo llama el worker de BullMQ al vencer).
   * Idempotente: si ya no está PENDING, no hace nada.
   */
  async expire(tradeId: string): Promise<void> {
    const trade = await this.prisma.trade.findUnique({
      where: { id: tradeId },
      include: { items: true },
    });
    if (!trade || trade.status !== TradeStatus.PENDING) return;
    await this.unlockAndSetStatus(trade, TradeStatus.EXPIRED);
  }

  /** Trades recibidos (donde el usuario es receptor). */
  async listIncoming(userId: string): Promise<TradeDto[]> {
    const trades = await this.prisma.trade.findMany({
      where: { receiverId: userId },
      orderBy: { createdAt: "desc" },
    });
    return Promise.all(trades.map((t) => this.getById(t.id, userId)));
  }

  /** Trades propuestos por el usuario. */
  async listOutgoing(userId: string): Promise<TradeDto[]> {
    const trades = await this.prisma.trade.findMany({
      where: { proposerId: userId },
      orderBy: { createdAt: "desc" },
    });
    return Promise.all(trades.map((t) => this.getById(t.id, userId)));
  }

  /** Detalle de un trade (solo proponente o receptor pueden verlo). */
  async getById(tradeId: string, userId: string): Promise<TradeDto> {
    const trade = await this.prisma.trade.findUnique({
      where: { id: tradeId },
      include: {
        proposer: { select: { username: true } },
        receiver: { select: { username: true } },
        items: { include: { userSticker: { include: { sticker: true } } } },
      },
    });
    if (!trade) throw new NotFoundException("Trade no encontrado");
    if (trade.proposerId !== userId && trade.receiverId !== userId) {
      throw new ForbiddenException("No participas en este intercambio");
    }

    const toItem = (
      it: (typeof trade.items)[number],
    ): TradeItemDto => ({
      userStickerId: it.userStickerId,
      side: it.side,
      stickerId: it.userSticker.stickerId,
      name: it.userSticker.sticker.name,
      imageUrl: it.userSticker.sticker.imageUrl,
      number: it.userSticker.sticker.number,
      rarity: it.userSticker.sticker.rarity,
      serialNumber: it.userSticker.serialNumber,
    });

    return {
      id: trade.id,
      proposerId: trade.proposerId,
      proposerUsername: trade.proposer.username,
      receiverId: trade.receiverId,
      receiverUsername: trade.receiver.username,
      status: trade.status,
      createdAt: trade.createdAt.toISOString(),
      expiresAt: trade.expiresAt.toISOString(),
      proposerItems: trade.items
        .filter((i) => i.side === TradeSide.PROPOSER)
        .map(toItem),
      receiverItems: trade.items
        .filter((i) => i.side === TradeSide.RECEIVER)
        .map(toItem),
    };
  }

  // ───────────────────────── Helpers ─────────────────────────

  /** Verifica que las estampillas existan, sean del dueño y no estén bloqueadas. */
  private async assertOwnedAndFree(ids: string[], ownerId: string) {
    if (ids.length === 0) return;
    const stickers = await this.prisma.userSticker.findMany({
      where: { id: { in: ids } },
    });
    if (stickers.length !== ids.length) {
      throw new BadRequestException("Alguna estampilla no existe");
    }
    for (const s of stickers) {
      if (s.userId !== ownerId) {
        throw new BadRequestException(
          "Alguna estampilla no pertenece al dueño indicado",
        );
      }
      if (s.isLocked) {
        throw new BadRequestException(
          "Alguna estampilla está bloqueada (en otro trade o listada)",
        );
      }
    }
  }

  private async loadPending(tradeId: string) {
    const trade = await this.prisma.trade.findUnique({
      where: { id: tradeId },
      include: { items: true },
    });
    if (!trade) throw new NotFoundException("Trade no encontrado");
    if (trade.status !== TradeStatus.PENDING) {
      throw new BadRequestException(
        `El trade no está pendiente (estado: ${trade.status})`,
      );
    }
    if (trade.expiresAt.getTime() < Date.now()) {
      // Vencido pero aún PENDING: lo expiramos al vuelo.
      await this.unlockAndSetStatus(trade, TradeStatus.EXPIRED);
      throw new BadRequestException("El trade ha expirado");
    }
    return trade;
  }

  private async unlockAndSetStatus(
    trade: Prisma.TradeGetPayload<{ include: { items: true } }>,
    status: TradeStatus,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await tx.userSticker.updateMany({
        where: { id: { in: trade.items.map((i) => i.userStickerId) } },
        data: { isLocked: false },
      });
      await tx.trade.update({ where: { id: trade.id }, data: { status } });
    });
  }
}
