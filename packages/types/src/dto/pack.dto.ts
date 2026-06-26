import type { Rarity } from "../enums";

/** Sobre disponible para comprar. */
export interface PackDto {
  id: string;
  albumId: string;
  name: string;
  priceGemas: number;
  stickerCount: number;
  isActive: boolean;
}

/** Una estampilla obtenida al abrir un sobre. */
export interface OpenedSticker {
  stickerId: string;
  userStickerId: string;
  name: string;
  imageUrl: string;
  number: number;
  rarity: Rarity;
  serialNumber: number;
  /** true si es la primera copia que el usuario obtiene de esta estampilla. */
  isNew: boolean;
}

/** Resultado de abrir un sobre. */
export interface OpenPackResult {
  packId: string;
  items: OpenedSticker[];
  gemasBalance: number; // balance de Gemas tras el cobro
  pityTriggered: boolean; // si el pity forzó una RARE+
}
