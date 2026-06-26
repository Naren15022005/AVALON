import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { IsIn, IsString } from "class-validator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { UserRole } from "@avalon/types";
import type { JwtPayload } from "@avalon/types";
import { KycService } from "./kyc.service";

class ReviewDto {
  @IsString()
  @IsIn(["VERIFIED", "REJECTED"])
  decision!: "VERIFIED" | "REJECTED";
}

@Controller("kyc")
@UseGuards(JwtAuthGuard)
export class KycController {
  constructor(private readonly kyc: KycService) {}

  @Get("status")
  status(@CurrentUser() user: JwtPayload) {
    return this.kyc.getStatus(user.sub);
  }

  @Post("submit")
  submit(@CurrentUser() user: JwtPayload) {
    return this.kyc.submit(user.sub);
  }

  /** ADMIN aprueba o rechaza el KYC de un usuario. */
  @Post("review/:userId")
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  review(@Param("userId") userId: string, @Body() dto: ReviewDto) {
    return this.kyc.review(userId, dto.decision);
  }
}
