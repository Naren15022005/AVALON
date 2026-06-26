import { Injectable } from "@nestjs/common";
import { Prisma, TxType } from "@avalon/db";
import { WalletService } from "../wallet/wallet.service";

type Tx = Prisma.TransactionClient;

/** Bono (topado) en Coronas por completar un álbum. */
const ALBUM_COMPLETION_REWARD = 100;

/**
 * Faucets de Coronas controlados: revenue share a creadores y bono por completar
 * álbum. Ambos se ejecutan DENTRO de la transacción del caller (apertura de
 * sobre, trade, compra) y son idempotentes vía la clave del ledger.
 */
@Injectable()
export class RewardsService {
  constructor(private readonly wallet: WalletService) {}

  /**
   * Revenue share al creador de un álbum UGC cuando se abre uno de sus sobres.
   * No paga si el comprador es el propio creador (evita un wash de Coronas).
   * Devuelve las Coronas abonadas (0 si no aplica).
   */
  async payCreatorRevenue(
    tx: Tx,
    params: {
      albumId: string;
      buyerId: string;
      gemasSpent: number;
      idempotencyKey: string;
    },
  ): Promise<number> {
    const album = await tx.album.findUnique({
      where: { id: params.albumId },
      select: { type: true, creatorId: true, revenueShareBps: true },
    });
    if (
      !album ||
      album.type !== "UGC" ||
      !album.creatorId ||
      album.creatorId === params.buyerId
    ) {
      return 0;
    }
    const revenue = Math.floor(
      (params.gemasSpent * album.revenueShareBps) / 10000,
    );
    if (revenue <= 0) return 0;

    await this.wallet.creditCoronas(
      {
        userId: album.creatorId,
        amount: revenue,
        type: TxType.CREATOR_REVENUE,
        idempotencyKey: `${params.idempotencyKey}:creator`,
        referenceId: params.albumId,
      },
      tx,
    );
    return revenue;
  }

  /**
   * Si el usuario ahora posee TODAS las estampillas distintas del álbum, le
   * abona el bono (una sola vez, idempotente por usuario+álbum).
   */
  async checkAlbumCompletion(
    tx: Tx,
    userId: string,
    albumId: string,
  ): Promise<boolean> {
    const total = await tx.sticker.count({ where: { albumId } });
    if (total === 0) return false;

    const ownedDistinct = await tx.userSticker.findMany({
      where: { userId, sticker: { albumId } },
      distinct: ["stickerId"],
      select: { stickerId: true },
    });
    if (ownedDistinct.length < total) return false;

    // creditCoronas es idempotente: si ya se pagó este bono, no duplica.
    const key = `completion:${userId}:${albumId}`;
    const existing = await tx.transaction.findUnique({
      where: { idempotencyKey: key },
    });
    if (existing) return false;

    await this.wallet.creditCoronas(
      {
        userId,
        amount: ALBUM_COMPLETION_REWARD,
        type: TxType.ALBUM_COMPLETION_REWARD,
        idempotencyKey: key,
        referenceId: albumId,
      },
      tx,
    );
    return true;
  }
}
