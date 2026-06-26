import { Controller, Get, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { JwtPayload } from "@avalon/types";
import { OwnershipService } from "./ownership.service";

@Controller("collection")
@UseGuards(JwtAuthGuard)
export class OwnershipController {
  constructor(private readonly ownership: OwnershipService) {}

  /** Resumen de la colección del usuario (progreso por álbum). */
  @Get("me")
  myCollection(@CurrentUser() user: JwtPayload) {
    return this.ownership.getMyCollection(user.sub);
  }
}
