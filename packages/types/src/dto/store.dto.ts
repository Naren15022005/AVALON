import type {
  CosmeticType,
  SubscriptionPlan,
  SubscriptionStatus,
} from "../enums";

export interface CosmeticDto {
  id: string;
  name: string;
  type: CosmeticType;
  priceGemas: number;
  imageUrl: string | null;
  owned?: boolean;
  equipped?: boolean;
}

export interface SubscriptionDto {
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  currentPeriodEnd: string;
}

/** Derechos activos del usuario (lo que tiene desbloqueado). */
export interface EntitlementsDto {
  premium: boolean;
  studioPro: boolean;
}
