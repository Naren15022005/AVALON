import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { AlbumStatus, AlbumType, Rarity, UserRole } from "@avalon/db";
import type { AlbumSummary } from "@avalon/types";
import { PrismaService } from "../common/prisma/prisma.service";
import { StorageService } from "../storage/storage.service";
import { EntitlementsService } from "../store/entitlements.service";
import {
  CreateUgcAlbumDto,
  AddUgcStickerDto,
  CreateUgcPackDto,
} from "./dto/creator.dto";

/** Límite de álbumes para creadores sin Studio Pro. */
const FREE_ALBUM_LIMIT = 3;

@Injectable()
export class CreatorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly entitlements: EntitlementsService,
  ) {}

  /** Convierte al usuario en CREATOR (auto-alta para usar Avalon Studio). */
  async enroll(userId: string): Promise<{ role: UserRole }> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    if (user.role === UserRole.COLLECTOR) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { role: UserRole.CREATOR },
      });
      return { role: UserRole.CREATOR };
    }
    return { role: user.role };
  }

  /** Crea un álbum UGC en DRAFT, propiedad del creador. */
  async createAlbum(
    userId: string,
    dto: CreateUgcAlbumDto,
  ): Promise<AlbumSummary> {
    // Studio Pro elimina el límite de álbumes; sin él, tope para usuarios free.
    const hasPro = await this.entitlements.hasStudioPro(userId);
    if (!hasPro) {
      const count = await this.prisma.album.count({
        where: { creatorId: userId },
      });
      if (count >= FREE_ALBUM_LIMIT) {
        throw new BadRequestException(
          `Límite de ${FREE_ALBUM_LIMIT} álbumes alcanzado. Suscríbete a Studio Pro para crear más.`,
        );
      }
    }

    const album = await this.prisma.album.create({
      data: {
        title: dto.title,
        description: dto.description ?? null,
        coverImageUrl: dto.coverImageUrl ?? null,
        type: AlbumType.UGC,
        status: AlbumStatus.DRAFT,
        creatorId: userId,
      },
      include: { _count: { select: { stickers: true } } },
    });
    return this.toSummary(album);
  }

  /** Añade una estampilla a un álbum UGC propio que esté en DRAFT. */
  async addSticker(userId: string, albumId: string, dto: AddUgcStickerDto) {
    const album = await this.getOwnedDraft(userId, albumId);
    const rarity = this.parseRarity(dto.rarity);

    // Valida por magic bytes que la imagen subida es realmente una imagen
    // (no se fía del content-type declarado por el cliente).
    await this.storage.assertIsImage(dto.imageUrl);

    const dup = await this.prisma.sticker.findUnique({
      where: { albumId_number: { albumId: album.id, number: dto.number } },
    });
    if (dup) {
      throw new BadRequestException(`Ya existe la estampilla #${dto.number}`);
    }

    return this.prisma.sticker.create({
      data: {
        albumId: album.id,
        name: dto.name,
        imageUrl: dto.imageUrl,
        number: dto.number,
        rarity,
        weight: dto.weight,
        totalSupply: dto.totalSupply,
      },
    });
  }

  /** Crea un sobre para un álbum propio (precio en Gemas, cantidad). */
  async createPack(userId: string, albumId: string, dto: CreateUgcPackDto) {
    const album = await this.prisma.album.findUnique({ where: { id: albumId } });
    if (!album) throw new NotFoundException("Álbum no encontrado");
    if (album.creatorId !== userId) {
      throw new ForbiddenException("No eres el creador de este álbum");
    }
    return this.prisma.pack.create({
      data: {
        albumId,
        name: dto.name,
        priceGemas: dto.priceGemas,
        stickerCount: dto.stickerCount,
        isActive: true,
      },
    });
  }

  /** Envía el álbum a revisión (DRAFT → PENDING_REVIEW). */
  async submitForReview(
    userId: string,
    albumId: string,
  ): Promise<AlbumSummary> {
    const album = await this.getOwnedDraft(userId, albumId);
    const count = await this.prisma.sticker.count({
      where: { albumId: album.id },
    });
    if (count === 0) {
      throw new BadRequestException("Añade al menos una estampilla");
    }

    // Escaneo automático de contenido (NSFW/IP) antes de entrar a la cola.
    // TODO(integración): conectar un proveedor real (Rekognition / modelo propio).
    // Hoy es un stub que siempre marca "limpio"; la moderación humana sigue activa.
    await this.scanContentStub(album.id);

    const updated = await this.prisma.album.update({
      where: { id: album.id },
      data: { status: AlbumStatus.PENDING_REVIEW },
      include: { _count: { select: { stickers: true } } },
    });
    return this.toSummary(updated);
  }

  /** Álbumes creados por el usuario (cualquier estado). */
  async listMine(userId: string): Promise<AlbumSummary[]> {
    const albums = await this.prisma.album.findMany({
      where: { creatorId: userId },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { stickers: true } } },
    });
    return albums.map((a) => this.toSummary(a));
  }

  // ───────────────────────── Helpers ─────────────────────────

  /**
   * Stub de escaneo automático de contenido. En producción analizaría las
   * imágenes del álbum (NSFW / marcas registradas) y marcaría/bloquearía.
   */
  private async scanContentStub(_albumId: string): Promise<{ clean: boolean }> {
    // TODO(integración): llamar al proveedor real y, si no está limpio, dejar el
    // álbum en DRAFT con un flag de rechazo automático en lugar de PENDING_REVIEW.
    return { clean: true };
  }

  private async getOwnedDraft(userId: string, albumId: string) {
    const album = await this.prisma.album.findUnique({ where: { id: albumId } });
    if (!album) throw new NotFoundException("Álbum no encontrado");
    if (album.creatorId !== userId) {
      throw new ForbiddenException("No eres el creador de este álbum");
    }
    if (album.status !== AlbumStatus.DRAFT) {
      throw new BadRequestException(
        "Solo puedes editar álbumes en borrador (DRAFT)",
      );
    }
    return album;
  }

  private parseRarity(value: string): Rarity {
    if (!(value in Rarity)) {
      throw new BadRequestException(`Rareza inválida: ${value}`);
    }
    return value as Rarity;
  }

  private toSummary(album: {
    id: string;
    title: string;
    description: string | null;
    coverImageUrl: string | null;
    type: AlbumType;
    status: AlbumStatus;
    createdAt: Date;
    _count: { stickers: number };
  }): AlbumSummary {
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
