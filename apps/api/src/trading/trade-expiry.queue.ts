import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { Queue } from "bullmq";
import { getRedisConnectionOptions } from "../common/redis/redis-connection";

export const TRADE_EXPIRY_QUEUE = "trade-expiry";

/**
 * Productor de la cola de expiración de trades. Al crear un trade se programa
 * un job retrasado (delay = expiresAt - now); el worker lo procesa cuando vence.
 */
@Injectable()
export class TradeExpiryQueue implements OnModuleDestroy {
  private readonly queue: Queue;

  constructor() {
    this.queue = new Queue(TRADE_EXPIRY_QUEUE, {
      connection: getRedisConnectionOptions(),
    });
  }

  /** Programa la expiración de un trade. jobId = tradeId (idempotente). */
  async schedule(tradeId: string, expiresAt: Date): Promise<void> {
    const delay = Math.max(0, expiresAt.getTime() - Date.now());
    await this.queue.add(
      "expire",
      { tradeId },
      {
        jobId: tradeId,
        delay,
        removeOnComplete: true,
        removeOnFail: true,
      },
    );
  }

  async onModuleDestroy() {
    await this.queue.close();
  }
}
