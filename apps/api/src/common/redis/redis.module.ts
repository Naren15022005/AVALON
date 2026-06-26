import { Global, Module } from "@nestjs/common";
import Redis from "ioredis";

/** Token de inyección del cliente Redis. */
export const REDIS_CLIENT = "REDIS_CLIENT";

/**
 * Módulo global de Redis. Expone un cliente ioredis compartido,
 * usado por el pity system (contadores por usuario+álbum) y, más adelante,
 * por las colas de BullMQ (expiración de trades).
 */
@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: () => {
        const url = process.env.REDIS_URL ?? "redis://localhost:6379";
        return new Redis(url, { maxRetriesPerRequest: null });
      },
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}
