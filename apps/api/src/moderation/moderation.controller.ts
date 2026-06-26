import { Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { UserRole } from "@avalon/types";
import { ModerationService } from "./moderation.service";

@Controller("moderation")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  /** Cola de revisión (solo ADMIN). */
  @Get("queue")
  queue() {
    return this.moderation.queue();
  }

  @Post("albums/:id/approve")
  approve(@Param("id") id: string) {
    return this.moderation.approve(id);
  }

  @Post("albums/:id/reject")
  reject(@Param("id") id: string) {
    return this.moderation.reject(id);
  }
}
