import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ListingStatus, Prisma, Rarity, TxType } from "@avalon/db";
import type {
  BuyResult,
  ListingDto,
  MarketplaceFilters,
} from "@avalon/types";
import { PrismaService } from "../common/prisma/prisma.service";
import { WalletService } from "../wallet/wallet.service";
import { RewardsService } from "../rewards/rewards.service";
import { CreateListingDto } from "./dto/create-listing.dto";

/** Comisión del marketplace en puntos básicos (700 = 7%). */
const MARKET_FEE_BPS = 700;

@Injectable()
export class MarketplaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly rewards: RewardsService,
  ) {}

  /**
   * Crea un listado y bloquea la estampilla (escrow). El bloqueo es atómico:
   * solo se lista si la estampilla está libre (no en otro trade ni listada).
   */
  async createListing(
    sellerId: string,
    dto: CreateListingDto,
  ): Promise<ListingDto> {
    const us = await this.prisma.userSticker.findUnique({
      where: { id: dto.userStickerId },
    });
    if (!us) throw new NotFoundException("Estampilla no encontrada");
    if (us.userId !== sellerId) {
      throw new ForbiddenException("La estampilla no es tuya");
    }

    const listing = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.userSticker.updateMany({
        where: { id: dto.userStickerId, isLocked: false },
        data: { isLocked: true },
      });
      if (locked.count !== 1) {
        throw new BadRequestException(
          "La estampilla está bloqueada (en un trade o ya listada)",
        );
      }
      return tx.listing.create({
        data: {
          sellerId,
          userStickerId: dto.userStickerId,
          priceCoronas: dto.priceCoronas,
          status: ListingStatus.ACTIVE,
        },
      });
    });

    return this.getById(listing.id);
  }

  /** Cancela un listado ACTIVE y desbloquea la estampilla. */
  async cancelListing(listingId: string, sellerId: string): Promise<ListingDto> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
    });
    if (!listing) throw new NotFoundException("Listado no encontrado");
    if (listing.sellerId !== sellerId) {
      throw new ForbiddenException("No es tu listado");
    }
    if (listing.status !== ListingStatus.ACTIVE) {
      throw new BadRequestException("El listado no está activo");
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.userSticker.update({
        where: { id: listing.userStickerId },
        data: { isLocked: false },
      });
      await tx.listing.update({
        where: { id: listingId },
        data: { status: ListingStatus.CANCELLED },
      });
    });
    return this.getById(listingId);
  }

  /**
   * Compra un listado en Coronas. En UNA transacción:
   *   - debita Coronas al comprador (MARKET_BUY),
   *   - calcula el fee (7%), acredita (precio - fee) al vendedor (MARKET_SALE),
   *   - registra el fee en la wallet de plataforma (MARKET_FEE),
   *   - transfiere el ownership y marca el listado SOLD.
   * Idempotente vía la Idempotency-Key (sub-claves por asiento).
   */
  async buy(
    listingId: string,
    buyerId: string,
    idempotencyKey: string,
  ): Promise<BuyResult> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
    });
    if (!listing) throw new NotFoundException("Listado no encontrado");

    // Replay idempotente: si esta compra ya se procesó, devolver el resultado.
    const prevBuy = await this.prisma.transaction.findUnique({
      where: { idempotencyKey: `${idempotencyKey}:buy` },
    });
    if (prevBuy) {
      const balance = await this.wallet.getBalance(buyerId);
      const fee = this.calcFee(listing.priceCoronas);
      return {
        listingId,
        userStickerId: listing.userStickerId,
        pricePaid: listing.priceCoronas,
        fee,
        coronasBalance: balance.coronasBalance,
      };
    }

    if (listing.status !== ListingStatus.ACTIVE) {
      throw new BadRequestException("El listado ya no está disponible");
    }
    if (listing.sellerId === buyerId) {
      throw new BadRequestException("No puedes comprar tu propio listado");
    }

    const fee = this.calcFee(listing.priceCoronas);
    const sellerProceeds = listing.priceCoronas - fee;
    const platformUserId = await this.wallet.getPlatformUserId();

    await this.prisma.$transaction(async (tx) => {
      // 1. Cobrar al comprador (puede fallar por saldo insuficiente → revierte todo).
      await this.wallet.debitCoronas(
        {
          userId: buyerId,
          amount: listing.priceCoronas,
          type: TxType.MARKET_BUY,
          idempotencyKey: `${idempotencyKey}:buy`,
          referenceId: listingId,
        },
        tx,
      );

      // 2. Pagar al vendedor (precio - fee). Primera fuente real de Coronas.
      await this.wallet.creditCoronas(
        {
          userId: listing.sellerId,
          amount: sellerProceeds,
          type: TxType.MARKET_SALE,
          idempotencyKey: `${idempotencyKey}:sale`,
          referenceId: listingId,
        },
        tx,
      );

      // 3. Registrar el fee en la plataforma (sink).
      if (fee > 0) {
        await this.wallet.creditCoronas(
          {
            userId: platformUserId,
            amount: fee,
            type: TxType.MARKET_FEE,
            idempotencyKey: `${idempotencyKey}:fee`,
            referenceId: listingId,
          },
          tx,
        );
      }

      // 4. Transferir la estampilla y cerrar el listado.
      await tx.userSticker.update({
        where: { id: listing.userStickerId },
        data: { userId: buyerId, isLocked: false },
      });
      await tx.listing.update({
        where: { id: listingId },
        data: { status: ListingStatus.SOLD },
      });

      // ¿La compra completó un álbum para el comprador? → bono.
      const us = await tx.userSticker.findUnique({
        where: { id: listing.userStickerId },
        select: { sticker: { select: { albumId: true } } },
      });
      if (us) {
        await this.rewards.checkAlbumCompletion(tx, buyerId, us.sticker.albumId);
      }
    });

    const balance = await this.wallet.getBalance(buyerId);
    return {
      listingId,
      userStickerId: listing.userStickerId,
      pricePaid: listing.priceCoronas,
      fee,
      coronasBalance: balance.coronasBalance,
    };
  }

  /** Busca listados ACTIVE con filtros y paginación (limit/offset). */
  async browse(
    filters: MarketplaceFilters & { limit?: number; offset?: number },
  ): Promise<ListingDto[]> {
    const where: Prisma.ListingWhereInput = {
      status: ListingStatus.ACTIVE,
      priceCoronas: {
        gte: filters.minPrice,
        lte: filters.maxPrice,
      },
      userSticker: {
        sticker: {
          rarity: filters.rarity as Rarity | undefined,
          albumId: filters.albumId,
        },
      },
    };
    const take = Math.min(filters.limit ?? 24, 100);
    const listings = await this.prisma.listing.findMany({
      where,
      orderBy: { priceCoronas: "asc" },
      skip: filters.offset ?? 0,
      take,
    });
    return Promise.all(listings.map((l) => this.getById(l.id)));
  }

  /** Detalle de un listado con toda la info de la estampilla. */
  async getById(listingId: string): Promise<ListingDto> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: {
        seller: { select: { username: true } },
        userSticker: { include: { sticker: { include: { album: true } } } },
      },
    });
    if (!listing) throw new NotFoundException("Listado no encontrado");
    const s = listing.userSticker.sticker;
    return {
      id: listing.id,
      sellerId: listing.sellerId,
      sellerUsername: listing.seller.username,
      userStickerId: listing.userStickerId,
      stickerId: s.id,
      name: s.name,
      imageUrl: s.imageUrl,
      number: s.number,
      rarity: s.rarity,
      serialNumber: listing.userSticker.serialNumber,
      albumId: s.albumId,
      albumTitle: s.album.title,
      priceCoronas: listing.priceCoronas,
      status: listing.status,
      createdAt: listing.createdAt.toISOString(),
    };
  }

  private calcFee(price: number): number {
    return Math.floor((price * MARKET_FEE_BPS) / 10000);
  }
}
