import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { UserRole } from "@avalon/types";
import type { JwtPayload } from "@avalon/types";
import { CreatorService } from "./creator.service";
import { AuthService } from "../auth/auth.service";
import { setRefreshCookie } from "../auth/auth.cookie";
import {
  CreateUgcAlbumDto,
  AddUgcStickerDto,
  CreateUgcPackDto,
} from "./dto/creator.dto";

@Controller("creator")
@UseGuards(JwtAuthGuard)
export class CreatorController {
  constructor(
    private readonly creator: CreatorService,
    private readonly auth: AuthService,
  ) {}

  /**
   * Auto-alta como creador. Devuelve un token nuevo con el rol actualizado
   * (el JWT anterior lleva el rol viejo).
   */
  @Post("enroll")
  async enroll(
    @CurrentUser() user: JwtPayload,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.creator.enroll(user.sub);
    const result = await this.auth.reissueToken(user.sub);
    setRefreshCookie(res, result.refreshToken);
    return { accessToken: result.accessToken, user: result.user };
  }

  // A partir de aquí se requiere rol CREATOR (o ADMIN).

  @Get("albums")
  @UseGuards(RolesGuard)
  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  listMine(@CurrentUser() user: JwtPayload) {
    return this.creator.listMine(user.sub);
  }

  @Post("albums")
  @UseGuards(RolesGuard)
  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  createAlbum(@CurrentUser() user: JwtPayload, @Body() dto: CreateUgcAlbumDto) {
    return this.creator.createAlbum(user.sub, dto);
  }

  @Post("albums/:id/stickers")
  @UseGuards(RolesGuard)
  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  addSticker(
    @Param("id") id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: AddUgcStickerDto,
  ) {
    return this.creator.addSticker(user.sub, id, dto);
  }

  @Post("albums/:id/packs")
  @UseGuards(RolesGuard)
  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  createPack(
    @Param("id") id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateUgcPackDto,
  ) {
    return this.creator.createPack(user.sub, id, dto);
  }

  @Post("albums/:id/submit")
  @UseGuards(RolesGuard)
  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  submit(@Param("id") id: string, @CurrentUser() user: JwtPayload) {
    return this.creator.submitForReview(user.sub, id);
  }
}
