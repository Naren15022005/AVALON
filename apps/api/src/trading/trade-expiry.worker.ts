import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Worker } from "bullmq";
import { getRedisConnectionOptions } from "../common/redis/redis-connection";
import { TRADE_EXPIRY_QUEUE } from "./trade-expiry.queue";
import { TradingService } from "./trading.service";

/**
 * Worker que expira los trades PENDING al vencer su plazo. BullMQ entrega el
 * job con el delay programado; aquí solo delegamos en TradingService.expire
 * (que es idempotente: si el trade ya se resolvió, no hace nada).
 */
@Injectable()
export class TradeExpiryWorker implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;

  constructor(private readonly trading: TradingService) {}

  onModuleInit() {
    this.worker = new Worker(
      TRADE_EXPIRY_QUEUE,
      async (job) => {
        await this.trading.expire(job.data.tradeId as string);
      },
      { connection: getRedisConnectionOptions() },
    );
  }

  async onModuleDestroy() {
    await this.worker?.close();
  }
}
