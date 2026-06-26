import type { Rarity, TradeStatus, TradeSide } from "../enums";

/** Estampilla poseída, para seleccionar en un intercambio. */
export interface TradeableSticker {
  userStickerId: string;
  stickerId: string;
  name: string;
  imageUrl: string;
  number: number;
  rarity: Rarity;
  serialNumber: number;
  isLocked: boolean;
}

/** Perfil mínimo de otro usuario para iniciar un trade. */
export interface TradePartner {
  id: string;
  username: string;
  stickers: TradeableSticker[];
}

/** Crear una propuesta de intercambio. */
export interface CreateTradeDto {
  receiverId: string;
  /** UserStickers propios que ofrece el proponente. */
  proposerStickerIds: string[];
  /** UserStickers del receptor que el proponente quiere. */
  receiverStickerIds: string[];
}

/** Estampilla dentro de un trade (instancia poseída). */
export interface TradeItemDto {
  userStickerId: string;
  side: TradeSide;
  stickerId: string;
  name: string;
  imageUrl: string;
  number: number;
  rarity: Rarity;
  serialNumber: number;
}

/** Intercambio con sus dos lados. */
export interface TradeDto {
  id: string;
  proposerId: string;
  proposerUsername: string;
  receiverId: string;
  receiverUsername: string;
  status: TradeStatus;
  createdAt: string;
  expiresAt: string;
  proposerItems: TradeItemDto[];
  receiverItems: TradeItemDto[];
}
