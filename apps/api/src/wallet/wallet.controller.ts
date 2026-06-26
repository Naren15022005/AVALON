import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { JwtPayload } from "@avalon/types";
import { WalletService } from "./wallet.service";

@Controller("wallet")
@UseGuards(JwtAuthGuard)
export class WalletController {
  constructor(private readonly wallet: WalletService) {}

  /** Balance de Gemas y Coronas del usuario autenticado. */
  @Get("balance")
  getBalance(@CurrentUser() user: JwtPayload) {
    return this.wallet.getBalance(user.sub);
  }

  /** Historial de movimientos (ledger). */
  @Get("transactions")
  getTransactions(
    @CurrentUser() user: JwtPayload,
    @Query("limit") limit?: string,
  ) {
    return this.wallet.getTransactions(user.sub, limit ? Number(limit) : 50);
  }
}
