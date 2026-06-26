import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { AlbumStatus, AlbumType, Prisma, Rarity } from "@avalon/db";
import type {
  AlbumDetail,
  AlbumSummary,
  OwnershipState,
  StickerWithOwnership,
} from "@avalon/types";
import { PrismaService } from "../common/prisma/prisma.service";
import {
  CreateAlbumDto,
  CreateStickerDto,
  UpdateAlbumDto,
  UpdateStickerDto,
} from "./dto/album.dto";

@Injectable()
export class AlbumsService {
  constructor(private readonly prisma: PrismaService) {}

  // ───────────────────────── Administración (ADMIN) ─────────────────────────

  /** Crea un álbum oficial en estado DRAFT. */
  async createAlbum(dto: CreateAlbumDto): Promise<AlbumSummary> {
    const album = await this.prisma.album.create({
      data: {
        title: dto.title,
        description: dto.description ?? null,
        coverImageUrl: dto.coverImageUrl ?? null,
        type: AlbumType.OFFICIAL,
        status: AlbumStatus.DRAFT,
      },
      include: { _count: { select: { stickers: true } } },
    });
    return this.toSummary(album);
  }

  async updateAlbum(id: string, dto: UpdateAlbumDto): Promise<AlbumSummary> {
    await this.getAlbumOrThrow(id);
    const album = await this.prisma.album.update({
      where: { id },
      data: {
        title: dto.title,
        description: dto.description,
        coverImageUrl: dto.coverImageUrl,
      },
      include: { _count: { select: { stickers: true } } },
    });
    return this.toSummary(album);
  }

  /** Publica un álbum (debe tener al menos una estampilla). */
  async publishAlbum(id: string): Promise<AlbumSummary> {
    const album = await this.getAlbumOrThrow(id);
    const count = await this.prisma.sticker.count({ where: { albumId: id } });
    if (count === 0) {
      throw new BadRequestException(
        "No se puede publicar un álbum sin estampillas",
      );
    }
    const updated = await this.prisma.album.update({
      where: { id: album.id },
      data: { status: AlbumStatus.PUBLISHED },
      include: { _count: { select: { stickers: true } } },
    });
    return this.toSummary(updated);
  }

  async archiveAlbum(id: string): Promise<AlbumSummary> {
    await this.getAlbumOrThrow(id);
    const updated = await this.prisma.album.update({
      where: { id },
      data: { status: AlbumStatus.ARCHIVED },
      include: { _count: { select: { stickers: true } } },
    });
    return this.toSummary(updated);
  }

  /** Crea una estampilla dentro de un álbum. */
  async createSticker(albumId: string, dto: CreateStickerDto) {
    await this.getAlbumOrThrow(albumId);
    const rarity = this.parseRarity(dto.rarity);

    // El número debe ser único dentro del álbum (lo refuerza la BD, pero
    // damos un error claro antes de chocar con la constraint).
    const dup = await this.prisma.sticker.findUnique({
      where: { albumId_number: { albumId, number: dto.number } },
    });
    if (dup) {
      throw new BadRequestException(
        `Ya existe la estampilla #${dto.number} en este álbum`,
      );
    }

    const sticker = await this.prisma.sticker.create({
      data: {
        albumId,
        name: dto.name,
        imageUrl: dto.imageUrl,
        number: dto.number,
        rarity,
        weight: dto.weight,
        totalSupply: dto.totalSupply,
      },
    });
    return sticker;
  }

  async updateSticker(id: string, dto: UpdateStickerDto) {
    const sticker = await this.prisma.sticker.findUnique({ where: { id } });
    if (!sticker) throw new NotFoundException("Estampilla no encontrada");

    // No permitir bajar el supply por debajo de lo ya emitido.
    if (dto.totalSupply !== undefined && dto.totalSupply !== -1) {
      if (dto.totalSupply < sticker.mintedCount) {
        throw new BadRequestException(
          `totalSupply (${dto.totalSupply}) no puede ser menor que las copias ya emitidas (${sticker.mintedCount})`,
        );
      }
    }

    return this.prisma.sticker.update({
      where: { id },
      data: {
        name: dto.name,
        imageUrl: dto.imageUrl,
        rarity: dto.rarity ? this.parseRarity(dto.rarity) : undefined,
        weight: dto.weight,
        totalSupply: dto.totalSupply,
      },
    });
  }

  // ───────────────────────── Lectura pública ─────────────────────────

  /** Lista los álbumes publicados (descubrir). */
  async listPublished(): Promise<AlbumSummary[]> {
    const albums = await this.prisma.album.findMany({
      where: { status: AlbumStatus.PUBLISHED },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { stickers: true } } },
    });
    return albums.map((a) => this.toSummary(a));
  }

  /**
   * Detalle de un álbum con TODAS sus estampillas, marcando para el usuario
   * actual cuáles posee (faltante/poseída/repetida) y el progreso.
   */
  async getDetailForUser(
    albumId: string,
    userId: string,
  ): Promise<AlbumDetail> {
    const album = await this.prisma.album.findUnique({
      where: { id: albumId },
      include: {
        stickers: { orderBy: { number: "asc" } },
        _count: { select: { stickers: true } },
      },
    });
    if (!album) throw new NotFoundException("Álbum no encontrado");

    // Conteo de copias poseídas por el usuario, agrupado por estampilla.
    const owned = await this.prisma.userSticker.groupBy({
      by: ["stickerId"],
      where: {
        userId,
        sticker: { albumId },
      },
      _count: { _all: true },
    });
    const ownedMap = new Map(owned.map((o) => [o.stickerId, o._count._all]));

    const stickers: StickerWithOwnership[] = album.stickers.map((s) => {
      const ownedCount = ownedMap.get(s.id) ?? 0;
      const state: OwnershipState =
        ownedCount === 0 ? "MISSING" : ownedCount === 1 ? "OWNED" : "DUPLICATE";
      return {
        id: s.id,
        albumId: s.albumId,
        name: s.name,
        imageUrl: s.imageUrl,
        number: s.number,
        rarity: s.rarity,
        weight: s.weight,
        totalSupply: s.totalSupply,
        mintedCount: s.mintedCount,
        ownedCount,
        state,
      };
    });

    const ownedDistinct = stickers.filter((s) => s.ownedCount > 0).length;

    return {
      ...this.toSummary(album),
      stickers,
      ownedDistinct,
      totalDistinct: album.stickers.length,
    };
  }

  // ───────────────────────── Helpers ─────────────────────────

  private async getAlbumOrThrow(id: string) {
    const album = await this.prisma.album.findUnique({ where: { id } });
    if (!album) throw new NotFoundException("Álbum no encontrado");
    return album;
  }

  private parseRarity(value: string): Rarity {
    if (!(value in Rarity)) {
      throw new BadRequestException(
        `Rareza inválida: ${value}. Válidas: ${Object.keys(Rarity).join(", ")}`,
      );
    }
    return value as Rarity;
  }

  private toSummary(
    album: Prisma.AlbumGetPayload<{
      include: { _count: { select: { stickers: true } } };
    }>,
  ): AlbumSummary {
    return {
      id: album.id,
      title: album.title,
      description: album.description,
      coverImageUrl: album.coverImageUrl,
      type: album.type,
      status: album.status,
      stickerCount: album._count.stickers,
      createdAt: album.createdAt.toISOString(),
    };
  }
}
