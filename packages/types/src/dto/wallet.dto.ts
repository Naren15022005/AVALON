import type { Currency, TxType } from "../enums";

/** Balance de un usuario (ambas monedas siempre juntas para la UI). */
export interface WalletBalance {
  gemasBalance: number;
  coronasBalance: number;
  updatedAt: string;
}

/** Entrada del ledger (inmutable). */
export interface TransactionDto {
  id: string;
  currency: Currency;
  amount: number; // con signo
  type: TxType;
  referenceId: string | null;
  createdAt: string;
}
