import { Injectable, UnauthorizedException } from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import { AuthTokenType } from "@avalon/db";
import { PrismaService } from "../common/prisma/prisma.service";

/** Días de validez del refresh token. */
const REFRESH_TTL_DAYS = 30;
/** Horas de validez de los tokens de email/reset. */
const SHORT_TTL_HOURS = 2;

/**
 * Gestiona tokens opacos (refresh, verificación de email, reset de contraseña).
 * Solo se almacena el HASH (sha256); el valor en claro se entrega una vez al
 * usuario. Permite rotación y revocación.
 */
@Injectable()
export class TokenService {
  constructor(private readonly prisma: PrismaService) {}

  private hash(raw: string): string {
    return createHash("sha256").update(raw).digest("hex");
  }

  /** Crea un token de un tipo y devuelve el valor en claro (no se vuelve a ver). */
  async issue(userId: string, type: AuthTokenType): Promise<string> {
    const raw = randomBytes(32).toString("hex");
    const expiresAt = new Date();
    if (type === AuthTokenType.REFRESH) {
      expiresAt.setDate(expiresAt.getDate() + REFRESH_TTL_DAYS);
    } else {
      expiresAt.setHours(expiresAt.getHours() + SHORT_TTL_HOURS);
    }
    await this.prisma.authToken.create({
      data: { userId, type, tokenHash: this.hash(raw), expiresAt },
    });
    return raw;
  }

  /**
   * Valida un token (existe, tipo correcto, no revocado, no expirado).
   * Devuelve el userId. No lo consume.
   */
  async verify(raw: string, type: AuthTokenType): Promise<string> {
    const token = await this.prisma.authToken.findUnique({
      where: { tokenHash: this.hash(raw) },
    });
    if (
      !token ||
      token.type !== type ||
      token.revokedAt ||
      token.expiresAt.getTime() < Date.now()
    ) {
      throw new UnauthorizedException("Token inválido o expirado");
    }
    return token.userId;
  }

  /** Revoca un token concreto (por su valor en claro). */
  async revoke(raw: string): Promise<void> {
    await this.prisma.authToken.updateMany({
      where: { tokenHash: this.hash(raw), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Revoca todos los tokens de un tipo de un usuario (p. ej. tras resetear contraseña). */
  async revokeAllOfType(userId: string, type: AuthTokenType): Promise<void> {
    await this.prisma.authToken.updateMany({
      where: { userId, type, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * Rotación de refresh: valida el actual, lo revoca y emite uno nuevo.
   * Devuelve { userId, refreshToken } con el nuevo token en claro.
   */
  async rotateRefresh(
    raw: string,
  ): Promise<{ userId: string; refreshToken: string }> {
    const userId = await this.verify(raw, AuthTokenType.REFRESH);
    await this.revoke(raw);
    const refreshToken = await this.issue(userId, AuthTokenType.REFRESH);
    return { userId, refreshToken };
  }
}
