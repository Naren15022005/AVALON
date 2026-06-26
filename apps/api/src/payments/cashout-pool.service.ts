import { Inject, Injectable } from "@nestjs/common";
import type Redis from "ioredis";
import { REDIS_CLIENT } from "../common/redis/redis.module";

/**
 * Pool de cashout. Lleva en Redis el total de fiat ingresado por venta de Gemas
 * y el total ya pagado en cashouts. Regla de oro: nunca se paga más de lo que
 * ha entrado. Todos los importes en centavos.
 */
@Injectable()
export class CashoutPoolService {
  private static readonly RECEIVED = "pool:received_cents";
  private static readonly PAIDOUT = "pool:paidout_cents";

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  /** Suma al pool lo ingresado por una compra de Gemas confirmada. */
  async addReceived(cents: number): Promise<void> {
    await this.redis.incrby(CashoutPoolService.RECEIVED, cents);
  }

  /** Registra un pago de cashout (sale del pool). */
  async addPaidOut(cents: number): Promise<void> {
    await this.redis.incrby(CashoutPoolService.PAIDOUT, cents);
  }

  async getReceived(): Promise<number> {
    return parseInt((await this.redis.get(CashoutPoolService.RECEIVED)) ?? "0", 10);
  }

  async getPaidOut(): Promise<number> {
    return parseInt((await this.redis.get(CashoutPoolService.PAIDOUT)) ?? "0", 10);
  }

  /** Fiat disponible para pagar cashouts (received - paidOut). */
  async getAvailable(): Promise<number> {
    return (await this.getReceived()) - (await this.getPaidOut());
  }

  /** ¿Se pueden pagar `cents` sin exceder lo ingresado? */
  async canPay(cents: number): Promise<boolean> {
    return cents <= (await this.getAvailable());
  }
}
