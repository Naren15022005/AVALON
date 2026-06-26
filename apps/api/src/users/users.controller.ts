import { Controller, Get, Param, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { JwtPayload } from "@avalon/types";
import { UsersService } from "./users.service";

@Controller("users")
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /** Perfil del usuario autenticado. */
  @Get("me")
  me(@CurrentUser() user: JwtPayload) {
    return this.users.getProfile(user.sub);
  }

  /** Estampillas propias disponibles para intercambiar. */
  @Get("me/stickers")
  myStickers(@CurrentUser() user: JwtPayload) {
    return this.users.getMyTradeableStickers(user.sub);
  }

  /** Perfil + estampillas de otro usuario (para proponer un intercambio). */
  @Get(":username/partner")
  partner(@Param("username") username: string) {
    return this.users.getTradePartner(username);
  }
}
