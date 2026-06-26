import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import type { JwtPayload, PublicUser } from "@avalon/types";
import { AuthTokenType, User } from "@avalon/db";
import { PrismaService } from "../common/prisma/prisma.service";
import { WalletService } from "../wallet/wallet.service";
import { TokenService } from "./token.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";

/** Resultado interno de auth: incluye el refresh (va a cookie httpOnly). */
export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly wallet: WalletService,
    private readonly tokens: TokenService,
  ) {}

  /** Registro: crea usuario + wallet, emite tokens y dispara verificación de email. */
  async register(dto: RegisterDto): Promise<AuthResult> {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { username: dto.username }] },
    });
    if (existing) {
      throw new ConflictException("El email o username ya está en uso");
    }

    const passwordHash = await argon2.hash(dto.password);
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { email: dto.email, username: dto.username, passwordHash },
      });
      await this.wallet.createWallet(created.id, tx);
      return created;
    });

    await this.sendEmailVerification(user.id, user.email);
    return this.buildAuthResult(user);
  }

  /** Login: valida credenciales y emite tokens. */
  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) throw new UnauthorizedException("Credenciales inválidas");
    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) throw new UnauthorizedException("Credenciales inválidas");
    return this.buildAuthResult(user);
  }

  /** Rotación de refresh: valida el refresh, lo revoca y emite un par nuevo. */
  async refresh(rawRefresh: string): Promise<AuthResult> {
    const { userId, refreshToken } = await this.tokens.rotateRefresh(rawRefresh);
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    return {
      accessToken: this.signAccess(user),
      refreshToken,
      user: this.toPublicUser(user),
    };
  }

  /** Logout: revoca el refresh token actual. */
  async logout(rawRefresh?: string): Promise<void> {
    if (rawRefresh) await this.tokens.revoke(rawRefresh);
  }

  /**
   * Reemite tokens para un usuario (p. ej. tras cambiar de rol al hacerse CREATOR):
   * el JWT viejo lleva el rol anterior.
   */
  async reissueToken(userId: string): Promise<AuthResult> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    return this.buildAuthResult(user);
  }

  // ───────────────────────── Verificación de email ─────────────────────────

  private async sendEmailVerification(userId: string, email: string) {
    const token = await this.tokens.issue(userId, AuthTokenType.EMAIL_VERIFY);
    // TODO(integración email): enviar por proveedor real (SES/Resend...).
    // En local lo registramos para poder probar el flujo.
    this.logger.log(`📧 Verificación de email para ${email}: token=${token}`);
  }

  async verifyEmail(token: string): Promise<{ emailVerified: boolean }> {
    const userId = await this.tokens.verify(token, AuthTokenType.EMAIL_VERIFY);
    await this.prisma.user.update({
      where: { id: userId },
      data: { emailVerified: true },
    });
    await this.tokens.revoke(token);
    return { emailVerified: true };
  }

  // ───────────────────────── Reset de contraseña ─────────────────────────

  /** No revela si el email existe (evita enumeración de usuarios). */
  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;
    const token = await this.tokens.issue(user.id, AuthTokenType.PASSWORD_RESET);
    // TODO(integración email): enviar enlace de reset por proveedor real.
    this.logger.log(`🔑 Reset de contraseña para ${email}: token=${token}`);
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const userId = await this.tokens.verify(token, AuthTokenType.PASSWORD_RESET);
    const passwordHash = await argon2.hash(newPassword);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
    await this.tokens.revoke(token);
    // Invalidar todas las sesiones tras cambiar la contraseña.
    await this.tokens.revokeAllOfType(userId, AuthTokenType.REFRESH);
  }

  // ───────────────────────── Helpers ─────────────────────────

  private async buildAuthResult(user: User): Promise<AuthResult> {
    const refreshToken = await this.tokens.issue(
      user.id,
      AuthTokenType.REFRESH,
    );
    return {
      accessToken: this.signAccess(user),
      refreshToken,
      user: this.toPublicUser(user),
    };
  }

  private signAccess(user: User): string {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    return this.jwt.sign(payload);
  }

  toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      kycStatus: user.kycStatus,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
