import type { AlbumStatus, AlbumType, Rarity } from "../enums";

/** Estado de posesión de una estampilla para el usuario actual. */
export const OwnershipState = {
  MISSING: "MISSING", // no la tiene
  OWNED: "OWNED", // tiene exactamente una
  DUPLICATE: "DUPLICATE", // tiene más de una (repetidas)
} as const;
export type OwnershipState =
  (typeof OwnershipState)[keyof typeof OwnershipState];

/** Estampilla tal como se expone en el catálogo. */
export interface StickerDto {
  id: string;
  albumId: string;
  name: string;
  imageUrl: string;
  number: number;
  rarity: Rarity;
  weight: number;
  totalSupply: number;
  mintedCount: number;
}

/** Estampilla con la info de posesión del usuario actual (vista de colección). */
export interface StickerWithOwnership extends StickerDto {
  ownedCount: number;
  state: OwnershipState;
}

/** Álbum en listados. */
export interface AlbumSummary {
  id: string;
  title: string;
  description: string | null;
  coverImageUrl: string | null;
  type: AlbumType;
  status: AlbumStatus;
  stickerCount: number;
  createdAt: string;
}

/** Detalle de álbum + colección del usuario (progreso). */
export interface AlbumDetail extends AlbumSummary {
  stickers: StickerWithOwnership[];
  ownedDistinct: number; // estampillas distintas poseídas
  totalDistinct: number; // total de estampillas del álbum
}

/** Payloads de administración (ADMIN). */
export interface CreateAlbumDto {
  title: string;
  description?: string;
  coverImageUrl?: string;
}

export interface UpdateAlbumDto {
  title?: string;
  description?: string;
  coverImageUrl?: string;
}

export interface CreateStickerDto {
  name: string;
  imageUrl: string;
  number: number;
  rarity: Rarity;
  weight: number;
  totalSupply: number;
}

export interface UpdateStickerDto {
  name?: string;
  imageUrl?: string;
  rarity?: Rarity;
  weight?: number;
  totalSupply?: number;
}
