/**
 * Enums compartidos entre backend (NestJS) y frontend (Next.js).
 * Deben mantenerse sincronizados con los enums del schema de Prisma.
 * Esta es la única fuente de verdad para el contrato de la API.
 */

export const UserRole = {
  COLLECTOR: "COLLECTOR",
  CREATOR: "CREATOR",
  ADMIN: "ADMIN",
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const KycStatus = {
  NONE: "NONE",
  PENDING: "PENDING",
  VERIFIED: "VERIFIED",
  REJECTED: "REJECTED",
} as const;
export type KycStatus = (typeof KycStatus)[keyof typeof KycStatus];

export const Currency = {
  GEMAS: "GEMAS",
  CORONAS: "CORONAS",
} as const;
export type Currency = (typeof Currency)[keyof typeof Currency];

export const TxType = {
  GEM_PURCHASE: "GEM_PURCHASE",
  PACK_PURCHASE: "PACK_PURCHASE",
  MARKET_SALE: "MARKET_SALE",
  MARKET_BUY: "MARKET_BUY",
  TRADE_SETTLE: "TRADE_SETTLE",
  REWARD: "REWARD",
  CASHOUT: "CASHOUT",
  MARKET_FEE: "MARKET_FEE",
  CREATOR_REVENUE: "CREATOR_REVENUE",
  ALBUM_COMPLETION_REWARD: "ALBUM_COMPLETION_REWARD",
  COSMETIC_PURCHASE: "COSMETIC_PURCHASE",
  SUBSCRIPTION_PURCHASE: "SUBSCRIPTION_PURCHASE",
} as const;

export const CosmeticType = {
  STICKER_FRAME: "STICKER_FRAME",
  PROFILE_THEME: "PROFILE_THEME",
  PROFILE_BADGE: "PROFILE_BADGE",
} as const;
export type CosmeticType = (typeof CosmeticType)[keyof typeof CosmeticType];

export const SubscriptionPlan = {
  PREMIUM: "PREMIUM",
  STUDIO_PRO: "STUDIO_PRO",
} as const;
export type SubscriptionPlan =
  (typeof SubscriptionPlan)[keyof typeof SubscriptionPlan];

export const SubscriptionStatus = {
  ACTIVE: "ACTIVE",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
} as const;
export type SubscriptionStatus =
  (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];
export type TxType = (typeof TxType)[keyof typeof TxType];

export const AlbumType = {
  OFFICIAL: "OFFICIAL",
  UGC: "UGC",
} as const;
export type AlbumType = (typeof AlbumType)[keyof typeof AlbumType];

export const AlbumStatus = {
  DRAFT: "DRAFT",
  PENDING_REVIEW: "PENDING_REVIEW",
  PUBLISHED: "PUBLISHED",
  ARCHIVED: "ARCHIVED",
} as const;
export type AlbumStatus = (typeof AlbumStatus)[keyof typeof AlbumStatus];

export const Rarity = {
  COMMON: "COMMON",
  RARE: "RARE",
  EPIC: "EPIC",
  LEGENDARY: "LEGENDARY",
  SPECIAL: "SPECIAL",
} as const;
export type Rarity = (typeof Rarity)[keyof typeof Rarity];

export const ListingStatus = {
  ACTIVE: "ACTIVE",
  SOLD: "SOLD",
  CANCELLED: "CANCELLED",
} as const;
export type ListingStatus = (typeof ListingStatus)[keyof typeof ListingStatus];

export const TradeStatus = {
  PENDING: "PENDING",
  ACCEPTED: "ACCEPTED",
  REJECTED: "REJECTED",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
} as const;
export type TradeStatus = (typeof TradeStatus)[keyof typeof TradeStatus];

export const TradeSide = {
  PROPOSER: "PROPOSER",
  RECEIVER: "RECEIVER",
} as const;
export type TradeSide = (typeof TradeSide)[keyof typeof TradeSide];

export const CashoutStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  PAID: "PAID",
  REJECTED: "REJECTED",
} as const;
export type CashoutStatus = (typeof CashoutStatus)[keyof typeof CashoutStatus];
