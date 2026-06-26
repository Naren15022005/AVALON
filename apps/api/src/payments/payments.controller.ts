import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { RawBodyRequest } from "@nestjs/common";
import type { Request } from "express";
import { IsInt, IsString, Min } from "class-validator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { UserRole } from "@avalon/types";
import type { JwtPayload, PspWebhookDto } from "@avalon/types";
import { PaymentsService } from "./payments.service";
import { CashoutPoolService } from "./cashout-pool.service";

class CheckoutDto {
  @IsInt()
  @Min(1)
  gemasAmount!: number;
}

class WebhookDto {
  @IsString() reference!: string;
  @IsString() pspTransactionId!: string;
  @IsString() status!: "APPROVED" | "DECLINED";
}

@Controller("payments")
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly pool: CashoutPoolService,
  ) {}

  /** Inicia la compra de Gemas (devuelve datos del checkout del PSP). */
  @Post("gemas/checkout")
  @UseGuards(JwtAuthGuard)
  checkout(@CurrentUser() user: JwtPayload, @Body() dto: CheckoutDto) {
    return this.payments.checkout(user.sub, dto.gemasAmount);
  }

  /**
   * Webhook del PSP. SIN guard de JWT (lo llama el gateway). Se valida con la
   * firma HMAC-SHA256 del cuerpo CRUDO (no del JSON re-serializado).
   */
  @Post("webhook")
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  webhook(
    @Req() req: RawBodyRequest<Request>,
    @Body() dto: WebhookDto,
    @Headers("x-psp-signature") signature?: string,
  ) {
    const raw = req.rawBody;
    if (!raw) throw new BadRequestException("Falta el cuerpo de la petición");
    this.payments.verifySignature(raw, signature);
    return this.payments.handleWebhook(dto as PspWebhookDto);
  }

  /** Estado del pool de cashout (solo ADMIN). */
  @Get("pool")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async poolStatus() {
    return {
      receivedCents: await this.pool.getReceived(),
      paidOutCents: await this.pool.getPaidOut(),
      availableCents: await this.pool.getAvailable(),
    };
  }
}
