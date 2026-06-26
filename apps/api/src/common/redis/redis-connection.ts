/**
 * Opciones de conexión a Redis parseadas desde REDIS_URL.
 * BullMQ gestiona su propia conexión (necesita conexiones bloqueantes), por eso
 * le pasamos opciones en lugar de compartir la instancia de ioredis de la app.
 */
export interface RedisConnectionOptions {
  host: string;
  port: number;
  username?: string;
  password?: string;
}

export function getRedisConnectionOptions(): RedisConnectionOptions {
  const url = process.env.REDIS_URL ?? "redis://localhost:6379";
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: parsed.port ? parseInt(parsed.port, 10) : 6379,
    username: parsed.username || undefined,
    password: parsed.password || undefined,
  };
}
