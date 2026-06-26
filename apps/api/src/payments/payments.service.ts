import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type Redis from "ioredis";
import { TxType } from "@avalon/db";
import type { CheckoutResponse, PspWebhookDto } from "@avalon/types";
import { REDIS_CLIENT } from "../common/redis/redis.module";
import { WalletService } from "../wallet/wallet.service";
import { CashoutPoolService } from "./cashout-pool.service";
import { gemasToFiatCents } from "./economy";

/**
 * Pagos: compra de Gemas vía PSP. Avalon NUNCA custodia dinero — orquesta.
 * El flujo:
 *   1. checkout: crea una intención y devuelve datos para el PSP.
 *   2. webhook del PSP: SOLO al confirmarse el pago se acreditan las Gemas
 *      (idempotente sobre el id de transacción del PSP) y se alimenta el pool.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly wallet: WalletService,
    private readonly pool: CashoutPoolService,
  ) {}

  private intentKey(reference: string) {
    return `payintent:${reference}`;
  }

  /** Crea una intención de compra de Gemas y devuelve datos para el checkout. */
  async checkout(userId: string, gemasAmount: number): Promise<CheckoutResponse> {
    if (!Number.isInteger(gemasAmount) || gemasAmount <= 0) {
      throw new BadRequestException("Cantidad de Gemas inválida");
    }
    const reference = randomUUID();
    const priceFiatCents = gemasToFiatCents(gemasAmount);

    // Guardamos la intención (la confirma el webhook). TTL 1 hora.
    await this.redis.set(
      this.intentKey(reference),
      JSON.stringify({ userId, gemasAmount, priceFiatCents }),
      "EX",
      3600,
    );

    // En producción aquí se crearía la transacción en el PSP (Wompi) y se
    // devolvería su checkout. En local devolvemos una URL simulada.
    return {
      reference,
      gemasAmount,
      priceFiatCents,
      checkoutUrl: `${process.env.PSP_CHECKOUT_URL ?? "https://psp.mock/checkout"}/${reference}`,
    };
  }

  /**
   * Verifica la firma del webhook como HMAC-SHA256 del cuerpo CRUDO (los bytes
   * exactos recibidos), comparada en tiempo constante. Lanza 401 si no valida.
   */
  verifySignature(rawBody: Buffer, signature?: string): void {
    const secret = process.env.PSP_WEBHOOK_SECRET ?? "dev-psp-secret";
    const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
    const provided = signature ?? "";
    const a = Buffer.from(expected);
    const b = Buffer.from(provided);
    // timingSafeEqual exige misma longitud; si difieren ya es inválida.
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException("Firma de webhook inválida");
    }
  }

  /**
   * Webhook del PSP. La firma se verifica antes (verifySignature con raw body).
   * Si el pago fue aprobado, acredita Gemas (idempotente) y alimenta el pool.
   */
  async handleWebhook(dto: PspWebhookDto): Promise<{ ok: boolean }> {
    if (dto.status !== "APPROVED") {
      this.logger.warn(`Pago no aprobado para ${dto.reference}: ${dto.status}`);
      return { ok: true };
    }

    const raw = await this.redis.get(this.intentKey(dto.reference));
    if (!raw) {
      // La intención no existe o expiró; podría ser un reintento ya procesado.
      this.logger.warn(`Intención no encontrada: ${dto.reference}`);
      return { ok: true };
    }
    const intent = JSON.parse(raw) as {
      userId: string;
      gemasAmount: number;
      priceFiatCents: number;
    };

    // Acreditar Gemas SOLO ahora (pago confirmado). Idempotente por el id del PSP:
    // si el webhook se reintenta, no se duplican las Gemas.
    const tx = await this.wallet.creditGemas({
      userId: intent.userId,
      amount: intent.gemasAmount,
      type: TxType.GEM_PURCHASE,
      idempotencyKey: `psp:${dto.pspTransactionId}`,
      referenceId: dto.reference,
    });

    // Solo alimentar el pool si fue una acreditación nueva (no un replay).
    // creditGemas devuelve el asiento; si ya existía, su createdAt es anterior.
    // Para robustez usamos SETNX como guard del "ya contado".
    const counted = await this.redis.set(
      `paycounted:${dto.pspTransactionId}`,
      "1",
      "NX",
    );
    if (counted === "OK") {
      await this.pool.addReceived(intent.priceFiatCents);
    }

    // Consumir la intención.
    await this.redis.del(this.intentKey(dto.reference));
    this.logger.log(`Gemas acreditadas (tx ${tx.id}) a ${intent.userId}`);
    return { ok: true };
  }
}
