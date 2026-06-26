import { Injectable } from "@nestjs/common";
import { SubscriptionPlan, SubscriptionStatus } from "@avalon/db";
import type { EntitlementsDto } from "@avalon/types";
import { PrismaService } from "../common/prisma/prisma.service";

/**
 * Derechos activos del usuario según sus suscripciones vigentes.
 * Otros módulos consultan esto para desbloquear funciones (p. ej. Studio Pro
 * sube el límite de álbumes del creador).
 */
@Injectable()
export class EntitlementsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string): Promise<EntitlementsDto> {
    const subs = await this.prisma.subscription.findMany({
      where: {
        userId,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: { gt: new Date() },
      },
    });
    return {
      premium: subs.some((s) => s.plan === SubscriptionPlan.PREMIUM),
      studioPro: subs.some((s) => s.plan === SubscriptionPlan.STUDIO_PRO),
    };
  }

  async hasStudioPro(userId: string): Promise<boolean> {
    return (await this.get(userId)).studioPro;
  }
}
