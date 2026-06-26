import { Inject, Injectable } from "@nestjs/common";
import type Redis from "ioredis";
import { REDIS_CLIENT } from "../common/redis/redis.module";

/**
 * Pity system: garantiza al menos una estampilla RARE+ cada K sobres por
 * usuario+álbum. El contador (sobres consecutivos sin RARE+) vive en Redis.
 */
@Injectable()
export class PityService {
  /** Número de sobres sin RARE+ tras el cual se fuerza una. */
  static readonly THRESHOLD = 10;

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  private key(userId: string, albumId: string): string {
    return `pity:${userId}:${albumId}`;
  }

  /** Contador actual de sobres consecutivos sin RARE+. */
  async getCounter(userId: string, albumId: string): Promise<number> {
    const v = await this.redis.get(this.key(userId, albumId));
    return v ? parseInt(v, 10) : 0;
  }

  /** ¿El próximo sobre debe forzar una RARE+? */
  async shouldForce(userId: string, albumId: string): Promise<boolean> {
    const counter = await this.getCounter(userId, albumId);
    return counter >= PityService.THRESHOLD - 1;
  }

  /**
   * Registra el resultado de un sobre: si trajo RARE+, resetea el contador;
   * si no, lo incrementa.
   */
  async record(
    userId: string,
    albumId: string,
    gotRarePlus: boolean,
  ): Promise<void> {
    const key = this.key(userId, albumId);
    if (gotRarePlus) {
      await this.redis.set(key, "0");
    } else {
      await this.redis.incr(key);
    }
  }
}
