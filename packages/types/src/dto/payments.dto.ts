import type { CashoutStatus, KycStatus } from "../enums";

/** Iniciar la compra de Gemas. */
export interface CheckoutGemasDto {
  gemasAmount: number;
}

/** Respuesta del checkout: referencia + datos para el PSP. */
export interface CheckoutResponse {
  reference: string;
  gemasAmount: number;
  priceFiatCents: number;
  checkoutUrl: string; // URL del PSP (mock en local)
}

/** Webhook del PSP (lo envía el gateway, no el cliente). */
export interface PspWebhookDto {
  reference: string;
  pspTransactionId: string;
  status: "APPROVED" | "DECLINED";
}

/** Estado KYC del usuario. */
export interface KycStatusDto {
  kycStatus: KycStatus;
}

/** Solicitar un retiro de Coronas. */
export interface RequestCashoutDto {
  amountCoronas: number;
}

/** Solicitud de cashout. */
export interface CashoutDto {
  id: string;
  amountCoronas: number;
  amountFiatCents: number;
  status: CashoutStatus;
  createdAt: string;
}

/** Estado del pool de cashout (solo informativo / admin). */
export interface CashoutPoolDto {
  receivedCents: number; // total ingresado por venta de Gemas
  paidOutCents: number; // total pagado en cashouts
  availableCents: number; // received - paidOut
}
