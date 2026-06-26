import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { SubscriptionPlan, SubscriptionStatus, TxType } from "@avalon/db";
import type { CosmeticDto, SubscriptionDto } from "@avalon/types";
import { PrismaService } from "../common/prisma/prisma.service";
import { WalletService } from "../wallet/wallet.service";

/** Precio en Gemas por 30 días de cada plan. */
const PLAN_PRICE_GEMAS: Record<SubscriptionPlan, number> = {
  PREMIUM: 500,
  STUDIO_PRO: 1000,
};
const PERIOD_DAYS = 30;

/**
 * Tienda: cosméticos (sink de Gemas) y suscripciones. Hoy las suscripciones se
 * pagan con Gemas por periodos de 30 días.
 * TODO(integración): cobro RECURRENTE real vía PSP (Bloque 2) en lugar de Gemas.
 */
@Injectable()
export class StoreService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
  ) {}

  // ───────────────────────── Cosméticos ─────────────────────────

  /** Catálogo de cosméticos activos, marcando los que posee el usuario. */
  async listCosmetics(userId: string): Promise<CosmeticDto[]> {
    const [cosmetics, owned] = await Promise.all([
      this.prisma.cosmetic.findMany({ where: { isActive: true } }),
      this.prisma.userCosmetic.findMany({ where: { userId } }),
    ]);
    const ownedMap = new Map(owned.map((o) => [o.cosmeticId, o]));
    return cosmetics.map((c) => ({
      id: c.id,
      name: c.name,
      type: c.type,
      priceGemas: c.priceGemas,
      imageUrl: c.imageUrl,
      owned: ownedMap.has(c.id),
      equipped: ownedMap.get(c.id)?.equipped ?? false,
    }));
  }

  /** Compra un cosmético (debita Gemas, idempotente). */
  async buyCosmetic(
    userId: string,
    cosmeticId: string,
    idempotencyKey: string,
  ): Promise<CosmeticDto> {
    const cosmetic = await this.prisma.cosmetic.findUnique({
      where: { id: cosmeticId },
    });
    if (!cosmetic || !cosmetic.isActive) {
      throw new NotFoundException("Cosmético no encontrado");
    }
    const already = await this.prisma.userCosmetic.findUnique({
      where: { userId_cosmeticId: { userId, cosmeticId } },
    });
    if (already) throw new BadRequestException("Ya posees este cosmético");

    await this.prisma.$transaction(async (tx) => {
      await this.wallet.debitGemas(
        {
          userId,
          amount: cosmetic.priceGemas,
          type: TxType.COSMETIC_PURCHASE,
          idempotencyKey,
          referenceId: cosmeticId,
        },
        tx,
      );
      await tx.userCosmetic.create({ data: { userId, cosmeticId } });
    });

    return {
      id: cosmetic.id,
      name: cosmetic.name,
      type: cosmetic.type,
      priceGemas: cosmetic.priceGemas,
      imageUrl: cosmetic.imageUrl,
      owned: true,
      equipped: false,
    };
  }

  /** Equipa/desequipa un cosmético poseído (uno por tipo). */
  async equipCosmetic(userId: string, cosmeticId: string): Promise<void> {
    const owned = await this.prisma.userCosmetic.findUnique({
      where: { userId_cosmeticId: { userId, cosmeticId } },
      include: { cosmetic: true },
    });
    if (!owned) throw new NotFoundException("No posees este cosmético");

    await this.prisma.$transaction(async (tx) => {
      // Solo un cosmético equipado por tipo.
      await tx.userCosmetic.updateMany({
        where: { userId, cosmetic: { type: owned.cosmetic.type } },
        data: { equipped: false },
      });
      await tx.userCosmetic.update({
        where: { id: owned.id },
        data: { equipped: true },
      });
    });
  }

  // ───────────────────────── Suscripciones ─────────────────────────

  async listSubscriptions(userId: string): Promise<SubscriptionDto[]> {
    const subs = await this.prisma.subscription.findMany({ where: { userId } });
    return subs.map((s) => ({
      plan: s.plan,
      status: s.status,
      currentPeriodEnd: s.currentPeriodEnd.toISOString(),
    }));
  }

  /**
   * Compra/renueva una suscripción por 30 días pagando con Gemas.
   * Si ya está activa, extiende el periodo; si no, lo crea desde hoy.
   */
  async buySubscription(
    userId: string,
    plan: SubscriptionPlan,
    idempotencyKey: string,
  ): Promise<SubscriptionDto> {
    const price = PLAN_PRICE_GEMAS[plan];

    const sub = await this.prisma.$transaction(async (tx) => {
      await this.wallet.debitGemas(
        {
          userId,
          amount: price,
          type: TxType.SUBSCRIPTION_PURCHASE,
          idempotencyKey,
          referenceId: plan,
        },
        tx,
      );

      const existing = await tx.subscription.findUnique({
        where: { userId_plan: { userId, plan } },
      });
      const base =
        existing && existing.currentPeriodEnd > new Date()
          ? existing.currentPeriodEnd
          : new Date();
      const periodEnd = new Date(base);
      periodEnd.setDate(periodEnd.getDate() + PERIOD_DAYS);

      return tx.subscription.upsert({
        where: { userId_plan: { userId, plan } },
        create: {
          userId,
          plan,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodEnd: periodEnd,
        },
        update: {
          status: SubscriptionStatus.ACTIVE,
          currentPeriodEnd: periodEnd,
        },
      });
    });

    return {
      plan: sub.plan,
      status: sub.status,
      currentPeriodEnd: sub.currentPeriodEnd.toISOString(),
    };
  }

  async cancelSubscription(userId: string, plan: SubscriptionPlan): Promise<void> {
    await this.prisma.subscription.updateMany({
      where: { userId, plan },
      data: { status: SubscriptionStatus.CANCELLED },
    });
  }
}
