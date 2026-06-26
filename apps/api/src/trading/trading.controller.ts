import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { JwtPayload } from "@avalon/types";
import { TradingService } from "./trading.service";
import { CreateTradeDto } from "./dto/create-trade.dto";

@Controller("trades")
@UseGuards(JwtAuthGuard)
export class TradingController {
  constructor(private readonly trading: TradingService) {}

  /** Lista trades entrantes o salientes (?box=incoming|outgoing). */
  @Get()
  list(
    @CurrentUser() user: JwtPayload,
    @Query("box") box?: "incoming" | "outgoing",
  ) {
    return box === "outgoing"
      ? this.trading.listOutgoing(user.sub)
      : this.trading.listIncoming(user.sub);
  }

  @Get(":id")
  detail(@Param("id") id: string, @CurrentUser() user: JwtPayload) {
    return this.trading.getById(id, user.sub);
  }

  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateTradeDto) {
    return this.trading.create(user.sub, dto);
  }

  @Post(":id/accept")
  accept(@Param("id") id: string, @CurrentUser() user: JwtPayload) {
    return this.trading.accept(id, user.sub);
  }

  @Post(":id/reject")
  reject(@Param("id") id: string, @CurrentUser() user: JwtPayload) {
    return this.trading.reject(id, user.sub);
  }

  @Post(":id/cancel")
  cancel(@Param("id") id: string, @CurrentUser() user: JwtPayload) {
    return this.trading.cancel(id, user.sub);
  }
}
