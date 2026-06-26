import { Injectable, NotFoundException } from "@nestjs/common";
import { Rarity, TradeStatus, TxType } from "@avalon/db";
import type {
  Achievement,
  FeedItem,
  LeaderboardEntry,
  LeaderboardMetric,
  PublicProfile,
} from "@avalon/types";
import { PrismaService } from "../common/prisma/prisma.service";

/**
 * Capa social: perfiles públicos, leaderboards, logros y feed. Todo se DERIVA
 * de los datos existentes (no hay tablas nuevas): el historial del ledger, la
 * colección y los trades son suficientes.
 */
@Injectable()
export class SocialService {
  constructor(private readonly prisma: PrismaService) {}

  /** Perfil público + estadísticas + logros derivados. */
  async getProfile(username: string): Promise<PublicProfile> {
    const user = await this.prisma.user.findUnique({
      where: { username },
      include: { wallet: true },
    });
    if (!user) throw new NotFoundException("Usuario no encontrado");

    const [totalCopies, distinct, completions, achievements] =
      await Promise.all([
        this.prisma.userSticker.count({ where: { userId: user.id } }),
        this.prisma.userSticker.findMany({
          where: { userId: user.id },
          distinct: ["stickerId"],
          select: { stickerId: true },
        }),
        this.countCompletions(user.id),
        this.computeAchievements(user.id),
      ]);

    return {
      username: user.username,
      role: user.role,
      joinedAt: user.createdAt.toISOString(),
      totalCopies,
      distinctStickers: distinct.length,
      albumsCompleted: completions,
      achievements,
    };
  }

  /** Leaderboard de una métrica (top 20). */
  async getLeaderboard(
    metric: LeaderboardMetric,
  ): Promise<LeaderboardEntry[]> {
    if (metric === "albums_completed") {
      return this.leaderboardByCompletions();
    }
    return this.leaderboardByStickers();
  }

  /** Feed global de actividad reciente (completar álbum + ventas). */
  async getFeed(): Promise<FeedItem[]> {
    const [completions, sales] = await Promise.all([
      this.prisma.transaction.findMany({
        where: { type: TxType.ALBUM_COMPLETION_REWARD },
        orderBy: { createdAt: "desc" },
        take: 15,
        include: { wallet: { include: { user: true } } },
      }),
      this.prisma.listing.findMany({
        where: { status: "SOLD" },
        orderBy: { createdAt: "desc" },
        take: 15,
        include: {
          seller: true,
          userSticker: { include: { sticker: true } },
        },
      }),
    ]);

    const items: FeedItem[] = [
      ...completions.map((c) => ({
        type: "ALBUM_COMPLETED" as const,
        username: c.wallet.user.username,
        detail: "completó un álbum",
        at: c.createdAt.toISOString(),
      })),
      ...sales.map((s) => ({
        type: "MARKET_SALE" as const,
        username: s.seller.username,
        detail: `vendió "${s.userSticker.sticker.name}" por ${s.priceCoronas} 👑`,
        at: s.createdAt.toISOString(),
      })),
    ];
    return items
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 20);
  }

  // ───────────────────────── Helpers ─────────────────────────

  private async countCompletions(userId: string): Promise<number> {
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) return 0;
    return this.prisma.transaction.count({
      where: { walletId: wallet.id, type: TxType.ALBUM_COMPLETION_REWARD },
    });
  }

  private async computeAchievements(userId: string): Promise<Achievement[]> {
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    const walletId = wallet?.id ?? "";

    const [firstPack, legendary, completions, trades, distinct] =
      await Promise.all([
        this.prisma.transaction.count({
          where: { walletId, type: TxType.PACK_PURCHASE },
        }),
        this.prisma.userSticker.count({
          where: {
            userId,
            sticker: { rarity: { in: [Rarity.LEGENDARY, Rarity.SPECIAL] } },
          },
        }),
        this.prisma.transaction.count({
          where: { walletId, type: TxType.ALBUM_COMPLETION_REWARD },
        }),
        this.prisma.trade.count({
          where: {
            status: TradeStatus.ACCEPTED,
            OR: [{ proposerId: userId }, { receiverId: userId }],
          },
        }),
        this.prisma.userSticker.findMany({
          where: { userId },
          distinct: ["stickerId"],
          select: { stickerId: true },
        }),
      ]);

    return [
      { id: "first_pack", label: "Primer sobre abierto", unlocked: firstPack > 0 },
      { id: "legendary", label: "Posee una Legendaria/Especial", unlocked: legendary > 0 },
      { id: "album_master", label: "Completó un álbum", unlocked: completions > 0 },
      { id: "trader", label: "Cerró un intercambio", unlocked: trades > 0 },
      { id: "collector_50", label: "50 estampillas distintas", unlocked: distinct.length >= 50 },
    ];
  }

  private async leaderboardByStickers(): Promise<LeaderboardEntry[]> {
    const grouped = await this.prisma.userSticker.groupBy({
      by: ["userId"],
      _count: { _all: true },
      orderBy: { _count: { userId: "desc" } },
      take: 20,
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: grouped.map((g) => g.userId) } },
      select: { id: true, username: true },
    });
    const nameMap = new Map(users.map((u) => [u.id, u.username]));
    return grouped.map((g, i) => ({
      username: nameMap.get(g.userId) ?? "—",
      value: g._count._all,
      rank: i + 1,
    }));
  }

  private async leaderboardByCompletions(): Promise<LeaderboardEntry[]> {
    const grouped = await this.prisma.transaction.groupBy({
      by: ["walletId"],
      where: { type: TxType.ALBUM_COMPLETION_REWARD },
      _count: { _all: true },
      orderBy: { _count: { walletId: "desc" } },
      take: 20,
    });
    const wallets = await this.prisma.wallet.findMany({
      where: { id: { in: grouped.map((g) => g.walletId) } },
      include: { user: { select: { username: true } } },
    });
    const nameMap = new Map(wallets.map((w) => [w.id, w.user.username]));
    return grouped.map((g, i) => ({
      username: nameMap.get(g.walletId) ?? "—",
      value: g._count._all,
      rank: i + 1,
    }));
  }
}
