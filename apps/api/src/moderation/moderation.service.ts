import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { AlbumStatus } from "@avalon/db";
import type { AlbumSummary } from "@avalon/types";
import { PrismaService } from "../common/prisma/prisma.service";

@Injectable()
export class ModerationService {
  constructor(private readonly prisma: PrismaService) {}

  /** Cola de álbumes UGC pendientes de revisión. */
  async queue(): Promise<AlbumSummary[]> {
    const albums = await this.prisma.album.findMany({
      where: { status: AlbumStatus.PENDING_REVIEW },
      orderBy: { createdAt: "asc" },
      include: {
        _count: { select: { stickers: true } },
        creator: { select: { username: true } },
      },
    });
    return albums.map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      coverImageUrl: a.coverImageUrl,
      type: a.type,
      status: a.status,
      stickerCount: a._count.stickers,
      createdAt: a.createdAt.toISOString(),
    }));
  }

  /** Aprueba un álbum: PENDING_REVIEW → PUBLISHED. */
  async approve(albumId: string): Promise<{ status: AlbumStatus }> {
    await this.assertPending(albumId);
    await this.prisma.album.update({
      where: { id: albumId },
      data: { status: AlbumStatus.PUBLISHED },
    });
    return { status: AlbumStatus.PUBLISHED };
  }

  /** Rechaza un álbum (takedown): PENDING_REVIEW → ARCHIVED. */
  async reject(albumId: string): Promise<{ status: AlbumStatus }> {
    await this.assertPending(albumId);
    await this.prisma.album.update({
      where: { id: albumId },
      data: { status: AlbumStatus.ARCHIVED },
    });
    return { status: AlbumStatus.ARCHIVED };
  }

  private async assertPending(albumId: string) {
    const album = await this.prisma.album.findUnique({
      where: { id: albumId },
    });
    if (!album) throw new NotFoundException("Álbum no encontrado");
    if (album.status !== AlbumStatus.PENDING_REVIEW) {
      throw new BadRequestException("El álbum no está en revisión");
    }
  }
}
