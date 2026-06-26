import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { IsInt, Min } from "class-validator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { UserRole } from "@avalon/types";
import type { JwtPayload } from "@avalon/types";
import { CashoutService } from "./cashout.service";

class RequestCashoutDto {
  @IsInt()
  @Min(1)
  amountCoronas!: number;
}

@Controller("cashout")
@UseGuards(JwtAuthGuard)
export class CashoutController {
  constructor(private readonly cashout: CashoutService) {}

  /** Solicitar un retiro (requiere KYC verificado). */
  @Post()
  request(@CurrentUser() user: JwtPayload, @Body() dto: RequestCashoutDto) {
    return this.cashout.request(user.sub, dto.amountCoronas);
  }

  /** Mis solicitudes de retiro. */
  @Get("me")
  mine(@CurrentUser() user: JwtPayload) {
    return this.cashout.listMine(user.sub);
  }

  // ───────── Administración (ADMIN) ─────────

  @Get("queue")
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  queue() {
    return this.cashout.queue();
  }

  @Post(":id/approve")
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  approve(@Param("id") id: string) {
    return this.cashout.approve(id);
  }

  @Post(":id/pay")
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  pay(@Param("id") id: string) {
    return this.cashout.pay(id);
  }

  @Post(":id/reject")
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  reject(@Param("id") id: string) {
    return this.cashout.reject(id);
  }
}
