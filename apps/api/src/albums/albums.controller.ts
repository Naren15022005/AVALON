import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { UserRole } from "@avalon/types";
import type { JwtPayload } from "@avalon/types";
import { AlbumsService } from "./albums.service";
import {
  CreateAlbumDto,
  CreateStickerDto,
  UpdateAlbumDto,
  UpdateStickerDto,
} from "./dto/album.dto";

@Controller("albums")
export class AlbumsController {
  constructor(private readonly albums: AlbumsService) {}

  // ───────── Lectura pública (requiere sesión para marcar posesión) ─────────

  /** Lista de álbumes publicados (descubrir). */
  @Get()
  @UseGuards(JwtAuthGuard)
  list() {
    return this.albums.listPublished();
  }

  /** Detalle del álbum + colección del usuario actual. */
  @Get(":id")
  @UseGuards(JwtAuthGuard)
  detail(@Param("id") id: string, @CurrentUser() user: JwtPayload) {
    return this.albums.getDetailForUser(id, user.sub);
  }

  // ───────────────────────── Administración (ADMIN) ─────────────────────────

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreateAlbumDto) {
    return this.albums.createAlbum(dto);
  }

  @Patch(":id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  update(@Param("id") id: string, @Body() dto: UpdateAlbumDto) {
    return this.albums.updateAlbum(id, dto);
  }

  @Post(":id/publish")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  publish(@Param("id") id: string) {
    return this.albums.publishAlbum(id);
  }

  @Post(":id/archive")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  archive(@Param("id") id: string) {
    return this.albums.archiveAlbum(id);
  }

  @Post(":id/stickers")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  addSticker(@Param("id") id: string, @Body() dto: CreateStickerDto) {
    return this.albums.createSticker(id, dto);
  }

  @Patch("stickers/:stickerId")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  updateSticker(
    @Param("stickerId") stickerId: string,
    @Body() dto: UpdateStickerDto,
  ) {
    return this.albums.updateSticker(stickerId, dto);
  }
}
