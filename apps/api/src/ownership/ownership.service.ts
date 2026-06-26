import { Injectable } from "@nestjs/common";
import { AlbumStatus } from "@avalon/db";
import { PrismaService } from "../common/prisma/prisma.service";

/** Resumen de progreso de un álbum para el usuario. */
export interface CollectionEntry {
  albumId: string;
  title: string;
  coverImageUrl: string | null;
  ownedDistinct: number;
  totalDistinct: number;
  totalCopies: number; // incluye repetidas
}

@Injectable()
export class OwnershipService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Colección del usuario: por cada álbum publicado donde posee al menos una
   * estampilla, devuelve su progreso (distintas poseídas / total del álbum).
   */
  async getMyCollection(userId: string): Promise<CollectionEntry[]> {
    // Álbumes en los que el usuario tiene alguna copia.
    const owned = await this.prisma.userSticker.findMany({
      where: { userId, sticker: { album: { status: AlbumStatus.PUBLISHED } } },
      select: { stickerId: true, sticker: { select: { albumId: true } } },
    });
    if (owned.length === 0) return [];

    // Agrupar por álbum.
    const byAlbum = new Map<
      string,
      { distinct: Set<string>; copies: number }
    >();
    for (const us of owned) {
      const albumId = us.sticker.albumId;
      const entry = byAlbum.get(albumId) ?? { distinct: new Set(), copies: 0 };
      entry.distinct.add(us.stickerId);
      entry.copies += 1;
      byAlbum.set(albumId, entry);
    }

    const albumIds = [...byAlbum.keys()];
    const albums = await this.prisma.album.findMany({
      where: { id: { in: albumIds } },
      include: { _count: { select: { stickers: true } } },
    });

    return albums.map((a) => {
      const entry = byAlbum.get(a.id)!;
      return {
        albumId: a.id,
        title: a.title,
        coverImageUrl: a.coverImageUrl,
        ownedDistinct: entry.distinct.size,
        totalDistinct: a._count.stickers,
        totalCopies: entry.copies,
      };
    });
  }
}
