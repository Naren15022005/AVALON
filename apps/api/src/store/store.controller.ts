import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { IsIn, IsString } from "class-validator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { JwtPayload } from "@avalon/types";
import { SubscriptionPlan } from "@avalon/db";
import { StoreService } from "./store.service";
import { EntitlementsService } from "./entitlements.service";

class BuySubDto {
  @IsString()
  @IsIn(["PREMIUM", "STUDIO_PRO"])
  plan!: SubscriptionPlan;
}

@Controller("store")
@UseGuards(JwtAuthGuard)
export class StoreController {
  constructor(
    private readonly store: StoreService,
    private readonly entitlements: EntitlementsService,
  ) {}

  @Get("entitlements")
  entitlementsOf(@CurrentUser() user: JwtPayload) {
    return this.entitlements.get(user.sub);
  }

  // ── Cosméticos ──
  @Get("cosmetics")
  cosmetics(@CurrentUser() user: JwtPayload) {
    return this.store.listCosmetics(user.sub);
  }

  @Post("cosmetics/:id/buy")
  buyCosmetic(
    @Param("id") id: string,
    @CurrentUser() user: JwtPayload,
    @Headers("idempotency-key") key?: string,
  ) {
    if (!key || key.trim().length < 8) {
      throw new BadRequestException("Falta el header Idempotency-Key");
    }
    return this.store.buyCosmetic(user.sub, id, key.trim());
  }

  @Post("cosmetics/:id/equip")
  equipCosmetic(@Param("id") id: string, @CurrentUser() user: JwtPayload) {
    return this.store.equipCosmetic(user.sub, id);
  }

  // ── Suscripciones ──
  @Get("subscriptions")
  subscriptions(@CurrentUser() user: JwtPayload) {
    return this.store.listSubscriptions(user.sub);
  }

  @Post("subscriptions/buy")
  buySubscription(
    @CurrentUser() user: JwtPayload,
    @Body() dto: BuySubDto,
    @Headers("idempotency-key") key?: string,
  ) {
    if (!key || key.trim().length < 8) {
      throw new BadRequestException("Falta el header Idempotency-Key");
    }
    return this.store.buySubscription(user.sub, dto.plan, key.trim());
  }

  @Post("subscriptions/cancel")
  cancelSubscription(@CurrentUser() user: JwtPayload, @Body() dto: BuySubDto) {
    return this.store.cancelSubscription(user.sub, dto.plan);
  }
}
