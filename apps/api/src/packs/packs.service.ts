import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, Rarity, TxType } from "@avalon/db";
import type { OpenPackResult, OpenedSticker, PackDto } from "@avalon/types";
import { PrismaService } from "../common/prisma/prisma.service";
import { WalletService } from "../wallet/wallet.service";
import { RewardsService } from "../rewards/rewards.service";
import { PityService } from "./pity.service";
import { weightedPick } from "./weighted-pick";

/** Rarezas que cuentan como "RARE+" para el pity system. */
const RARE_PLUS: Rarity[] = [
  Rarity.RARE,
  Rarity.EPIC,
  Rarity.LEGENDARY,
  Rarity.SPECIAL,
];

type Tx = Prisma.TransactionClient;

@Injectable()
export class PacksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly pity: PityService,
    private readonly rewards: RewardsService,
  ) {}

  /** Sobres activos de un álbum. */
  async listByAlbum(albumId: string): Promise<PackDto[]> {
    return this.prisma.pack.findMany({
      where: { albumId, isActive: true },
    });
  }

  /**
   * Abre un sobre. Todo el efecto monetario y el minteo ocurren en UNA
   * transacción de Prisma: o pasa todo (cobro + estampillas) o no pasa nada.
   *
   * - Idempotencia: misma Idempotency-Key → devuelve el MISMO resultado.
   * - Respeta totalSupply estrictamente (incremento condicional atómico).
   * - Pity: garantiza una RARE+ cada K sobres (contador en Redis).
   */
  async openPack(
    userId: string,
    packId: string,
    idempotencyKey: string,
  ): Promise<OpenPackResult> {
    const pack = await this.prisma.pack.findUnique({ where: { id: packId } });
    if (!pack || !pack.isActive) {
      throw new NotFoundException("Sobre no encontrado o inactivo");
    }

    // Replay idempotente: si ya se procesó esta clave, devolver el resultado previo.
    const existingTx = await this.prisma.transaction.findUnique({
      where: { idempotencyKey },
    });
    if (existingTx) {
      return this.loadPreviousResult(userId, packId, idempotencyKey);
    }

    // El pity se evalúa antes de la transacción (Redis no entra en la tx de BD).
    const forcePity = await this.pity.shouldForce(userId, pack.albumId);

    const { items, gotRarePlus, pityTriggered } = await this.prisma.$transaction(
      async (tx) => {
        // 1. Cobro de Gemas (idempotente; comparte la Idempotency-Key).
        await this.wallet.debitGemas(
          {
            userId,
            amount: pack.priceGemas,
            type: TxType.PACK_PURCHASE,
            idempotencyKey,
            referenceId: packId,
          },
          tx,
        );

        // 2. Sortear y acuñar N estampillas.
        const minted: OpenedSticker[] = [];
        let rarePlusDrawn = false;
        let pityUsed = false;

        for (let i = 0; i < pack.stickerCount; i++) {
          // Forzar RARE+ en la última posición si el pity está activo y aún
          // no salió ninguna RARE+ en este sobre.
          const mustForce =
            forcePity &&
            !rarePlusDrawn &&
            i === pack.stickerCount - 1;

          const picked = await this.drawOne(tx, pack.albumId, mustForce);
          if (mustForce && RARE_PLUS.includes(picked.rarity)) pityUsed = true;
          if (RARE_PLUS.includes(picked.rarity)) rarePlusDrawn = true;

          // ¿Es la primera copia de esta estampilla para el usuario?
          const prior = await tx.userSticker.count({
            where: { userId, stickerId: picked.id, NOT: { openingKey: idempotencyKey } },
          });

          const userSticker = await tx.userSticker.create({
            data: {
              userId,
              stickerId: picked.id,
              serialNumber: picked.serialNumber,
              openingKey: idempotencyKey,
            },
          });

          minted.push({
            stickerId: picked.id,
            userStickerId: userSticker.id,
            name: picked.name,
            imageUrl: picked.imageUrl,
            number: picked.number,
            rarity: picked.rarity,
            serialNumber: picked.serialNumber,
            isNew: prior === 0,
          });
        }

        // Revenue share al creador (si es álbum UGC) por las Gemas gastadas.
        await this.rewards.payCreatorRevenue(tx, {
          albumId: pack.albumId,
          buyerId: userId,
          gemasSpent: pack.priceGemas,
          idempotencyKey,
        });

        // Bono si esta apertura completó el álbum.
        await this.rewards.checkAlbumCompletion(tx, userId, pack.albumId);

        return {
          items: minted,
          gotRarePlus: rarePlusDrawn,
          pityTriggered: pityUsed,
        };
      },
    );

    // 3. Actualizar el contador de pity tras confirmar la transacción.
    await this.pity.record(userId, pack.albumId, gotRarePlus);

    const balance = await this.wallet.getBalance(userId);

    return {
      packId,
      items,
      gemasBalance: balance.gemasBalance,
      pityTriggered,
    };
  }

  /**
   * Sortea UNA estampilla del álbum respetando el supply.
   * Usa un incremento condicional atómico de mintedCount para que nunca se
   * exceda totalSupply ni siquiera bajo concurrencia.
   */
  private async drawOne(
    tx: Tx,
    albumId: string,
    forceRarePlus: boolean,
  ): Promise<{
    id: string;
    name: string;
    imageUrl: string;
    number: number;
    rarity: Rarity;
    serialNumber: number;
  }> {
    // Candidatas con supply disponible (-1 = ilimitado).
    const baseWhere: Prisma.StickerWhereInput = {
      albumId,
      OR: [
        { totalSupply: -1 },
        { mintedCount: { lt: this.prisma.sticker.fields.totalSupply } },
      ],
    };
    const where: Prisma.StickerWhereInput = forceRarePlus
      ? { AND: [baseWhere, { rarity: { in: RARE_PLUS } }] }
      : baseWhere;

    let candidates = await tx.sticker.findMany({ where });

    // Si se pidió forzar RARE+ pero no hay disponibles, caer a cualquiera.
    if (candidates.length === 0 && forceRarePlus) {
      candidates = await tx.sticker.findMany({ where: baseWhere });
    }
    if (candidates.length === 0) {
      throw new BadRequestException(
        "No hay estampillas con supply disponible en este álbum",
      );
    }

    // Intentar acuñar; si se perdió la carrera por el último ejemplar, reintentar.
    while (candidates.length > 0) {
      const picked = weightedPick(candidates);

      // Incremento condicional: solo si aún queda supply.
      const updated = await tx.sticker.updateMany({
        where:
          picked.totalSupply === -1
            ? { id: picked.id }
            : {
                id: picked.id,
                mintedCount: { lt: picked.totalSupply },
              },
        data: { mintedCount: { increment: 1 } },
      });

      if (updated.count === 1) {
        const fresh = await tx.sticker.findUniqueOrThrow({
          where: { id: picked.id },
        });
        return {
          id: fresh.id,
          name: fresh.name,
          imageUrl: fresh.imageUrl,
          number: fresh.number,
          rarity: fresh.rarity,
          serialNumber: fresh.mintedCount, // serial = nº de copia recién acuñada
        };
      }
      // Agotada: quitarla y reintentar con el resto.
      candidates = candidates.filter((c) => c.id !== picked.id);
    }

    throw new BadRequestException("Todas las candidatas se agotaron");
  }

  /** Reconstruye el resultado de una apertura ya procesada (replay idempotente). */
  private async loadPreviousResult(
    userId: string,
    packId: string,
    idempotencyKey: string,
  ): Promise<OpenPackResult> {
    const stickers = await this.prisma.userSticker.findMany({
      where: { openingKey: idempotencyKey, userId },
      include: { sticker: true },
      orderBy: { acquiredAt: "asc" },
    });
    const items: OpenedSticker[] = stickers.map((us) => ({
      stickerId: us.stickerId,
      userStickerId: us.id,
      name: us.sticker.name,
      imageUrl: us.sticker.imageUrl,
      number: us.sticker.number,
      rarity: us.sticker.rarity,
      serialNumber: us.serialNumber,
      isNew: false, // en un replay no se considera "nueva"
    }));
    const balance = await this.wallet.getBalance(userId);
    return { packId, items, gemasBalance: balance.gemasBalance, pityTriggered: false };
  }
}
