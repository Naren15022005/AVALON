import { Injectable, NotFoundException } from "@nestjs/common";
import type { PublicUser, TradePartner, TradeableSticker } from "@avalon/types";
import { PrismaService } from "../common/prisma/prisma.service";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Perfil público del usuario + su estado KYC. */
  async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException("Usuario no encontrado");
    return this.toPublic(user);
  }

  /**
   * Perfil de otro usuario por username + sus estampillas (para proponer trade).
   * Solo expone las no bloqueadas como candidatas a intercambio.
   */
  async getTradePartner(username: string): Promise<TradePartner> {
    const user = await this.prisma.user.findUnique({
      where: { username },
      include: {
        ownedStickers: {
          include: { sticker: true },
          orderBy: { acquiredAt: "desc" },
        },
      },
    });
    if (!user) throw new NotFoundException("Usuario no encontrado");

    const stickers: TradeableSticker[] = user.ownedStickers.map((us) => ({
      userStickerId: us.id,
      stickerId: us.stickerId,
      name: us.sticker.name,
      imageUrl: us.sticker.imageUrl,
      number: us.sticker.number,
      rarity: us.sticker.rarity,
      serialNumber: us.serialNumber,
      isLocked: us.isLocked,
    }));

    return { id: user.id, username: user.username, stickers };
  }

  /** Estampillas propias disponibles para intercambiar (no bloqueadas). */
  async getMyTradeableStickers(userId: string): Promise<TradeableSticker[]> {
    const owned = await this.prisma.userSticker.findMany({
      where: { userId },
      include: { sticker: true },
      orderBy: { acquiredAt: "desc" },
    });
    return owned.map((us) => ({
      userStickerId: us.id,
      stickerId: us.stickerId,
      name: us.sticker.name,
      imageUrl: us.sticker.imageUrl,
      number: us.sticker.number,
      rarity: us.sticker.rarity,
      serialNumber: us.serialNumber,
      isLocked: us.isLocked,
    }));
  }

  private toPublic(user: {
    id: string;
    email: string;
    username: string;
    role: PublicUser["role"];
    kycStatus: PublicUser["kycStatus"];
    createdAt: Date;
  }): PublicUser {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      kycStatus: user.kycStatus,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
