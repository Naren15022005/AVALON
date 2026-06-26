/**
 * Punto de entrada de @avalon/types.
 * Reexporta enums y DTOs compartidos. Los DTOs concretos de cada dominio
 * (auth, wallet, albums, ...) se irán añadiendo fase por fase.
 *
 * Nota: imports sin extensión. Node 24 ejecuta el .ts directamente
 * (type-stripping) y el bundler de Next resuelve igual; añadir ".js"
 * rompería la resolución en runtime de Node.
 */
export * from "./enums";
export * from "./dto/auth.dto";
export * from "./dto/wallet.dto";
export * from "./dto/album.dto";
export * from "./dto/pack.dto";
export * from "./dto/trade.dto";
export * from "./dto/marketplace.dto";
export * from "./dto/creator.dto";
export * from "./dto/payments.dto";
export * from "./dto/store.dto";
export * from "./dto/social.dto";

/** Sobre estándar de respuesta de error de la API. */
export interface ApiError {
  statusCode: number;
  message: string | string[];
  error?: string;
}
