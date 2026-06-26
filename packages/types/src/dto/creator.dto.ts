import type { Rarity } from "../enums";

/** Crear un álbum UGC (creador). */
export interface CreateUgcAlbumDto {
  title: string;
  description?: string;
  coverImageUrl?: string;
}

/** Añadir una estampilla a un álbum UGC. */
export interface AddUgcStickerDto {
  name: string;
  imageUrl: string;
  number: number;
  rarity: Rarity;
  weight: number;
  totalSupply: number;
}

/** Respuesta de presigned upload (POST con políticas de tamaño/tipo). */
export interface PresignResponse {
  uploadUrl: string;
  fields: Record<string, string>;
  publicUrl: string;
  key: string;
}
