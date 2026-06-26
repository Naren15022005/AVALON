import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import { Currency, Prisma, TxType } from "@avalon/db";
import { PrismaService } from "../common/prisma/prisma.service";

/**
 * Cliente de transacción de Prisma. Las operaciones de ledger pueden ejecutarse
 * dentro de una transacción mayor (apertura de sobre, compra en marketplace...)
 * o de forma independiente.
 */
type Tx = Prisma.TransactionClient;

/** Parámetros de un asiento contable. `amount` siempre positivo; el signo lo pone el helper. */
export interface LedgerParams {
  userId: string;
  amount: number; // positivo
  type: TxType;
  idempotencyKey: string;
  referenceId?: string | null;
}

@Injectable()
export class WalletService {
  constructor(private readonly prisma: PrismaService) {}

  /** Crea la wallet de un usuario (se llama al registrarse). */
  async createWallet(userId: string, tx?: Tx) {
    const client = tx ?? this.prisma;
    return client.wallet.create({ data: { userId } });
  }

  /** Email del usuario de sistema que acumula los fees del marketplace. */
  private static readonly PLATFORM_EMAIL = "platform@avalon.system";

  /**
   * Devuelve (creándolo si hace falta) el userId del usuario de plataforma.
   * Su wallet recibe los MARKET_FEE para que el ledger quede balanceado.
   */
  async getPlatformUserId(): Promise<string> {
    const existing = await this.prisma.user.findUnique({
      where: { email: WalletService.PLATFORM_EMAIL },
    });
    if (existing) return existing.id;

    const created = await this.prisma.user.create({
      data: {
        email: WalletService.PLATFORM_EMAIL,
        username: "avalon_platform",
        passwordHash: "-", // cuenta de sistema, sin login
        role: "ADMIN",
        wallet: { create: {} },
      },
    });
    return created.id;
  }

  /** Devuelve el balance de ambas monedas. */
  async getBalance(userId: string) {
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new NotFoundException("Wallet no encontrada");
    return {
      gemasBalance: wallet.gemasBalance,
      coronasBalance: wallet.coronasBalance,
      updatedAt: wallet.updatedAt.toISOString(),
    };
  }

  /** Lista las últimas transacciones del usuario (ledger). */
  async getTransactions(userId: string, limit = 50) {
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new NotFoundException("Wallet no encontrada");
    const txs = await this.prisma.transaction.findMany({
      where: { walletId: wallet.id },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return txs.map((t) => ({
      id: t.id,
      currency: t.currency,
      amount: t.amount,
      type: t.type,
      referenceId: t.referenceId,
      createdAt: t.createdAt.toISOString(),
    }));
  }

  // ───────────────────────── Helpers públicos ─────────────────────────
  // Cada uno escribe Transaction + actualiza balance en la MISMA tx de BD.

  creditGemas(p: LedgerParams, tx?: Tx) {
    return this.apply(Currency.GEMAS, +Math.abs(p.amount), p, tx);
  }

  debitGemas(p: LedgerParams, tx?: Tx) {
    return this.apply(Currency.GEMAS, -Math.abs(p.amount), p, tx);
  }

  creditCoronas(p: LedgerParams, tx?: Tx) {
    return this.apply(Currency.CORONAS, +Math.abs(p.amount), p, tx);
  }

  debitCoronas(p: LedgerParams, tx?: Tx) {
    return this.apply(Currency.CORONAS, -Math.abs(p.amount), p, tx);
  }

  // ───────────────────────── Núcleo del ledger ─────────────────────────

  /**
   * Aplica un asiento: valida idempotencia y saldo, actualiza balance e inserta
   * en el ledger. Si no se pasa `tx`, abre su propia transacción de Prisma.
   */
  private async apply(
    currency: Currency,
    signedAmount: number,
    p: LedgerParams,
    tx?: Tx,
  ) {
    if (!Number.isInteger(p.amount) || p.amount <= 0) {
      throw new BadRequestException("El monto debe ser un entero positivo");
    }
    const run = (client: Tx) =>
      this.applyInTx(client, currency, signedAmount, p);
    return tx ? run(tx) : this.prisma.$transaction((c) => run(c));
  }

  private async applyInTx(
    tx: Tx,
    currency: Currency,
    signedAmount: number,
    p: LedgerParams,
  ) {
    // 1. Idempotencia: si la clave ya se procesó, devolver el asiento previo
    //    sin duplicar el efecto (doble tap / reintento de red).
    const existing = await tx.transaction.findUnique({
      where: { idempotencyKey: p.idempotencyKey },
    });
    if (existing) return existing;

    // 2. Cargar wallet.
    const wallet = await tx.wallet.findUnique({ where: { userId: p.userId } });
    if (!wallet) throw new NotFoundException("Wallet no encontrada");

    const isGemas = currency === Currency.GEMAS;
    const current = isGemas ? wallet.gemasBalance : wallet.coronasBalance;
    const next = current + signedAmount;

    // 3. Nunca permitir balance negativo (saldo insuficiente en débitos).
    if (next < 0) {
      throw new BadRequestException(
        `Saldo insuficiente de ${currency}: tienes ${current}, necesitas ${Math.abs(signedAmount)}`,
      );
    }

    // 4. Actualizar balance cacheado.
    await tx.wallet.update({
      where: { id: wallet.id },
      data: isGemas ? { gemasBalance: next } : { coronasBalance: next },
    });

    // 5. Insertar asiento inmutable en el ledger (misma transacción).
    //    La unique constraint sobre idempotencyKey protege ante carreras.
    return tx.transaction.create({
      data: {
        walletId: wallet.id,
        currency,
        amount: signedAmount,
        type: p.type,
        referenceId: p.referenceId ?? null,
        idempotencyKey: p.idempotencyKey,
      },
    });
  }
}
