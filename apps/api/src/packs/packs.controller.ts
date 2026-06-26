import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { JwtPayload } from "@avalon/types";
import { PacksService } from "./packs.service";

@Controller()
@UseGuards(JwtAuthGuard)
export class PacksController {
  constructor(private readonly packs: PacksService) {}

  /** Sobres disponibles de un álbum. */
  @Get("albums/:albumId/packs")
  list(@Param("albumId") albumId: string) {
    return this.packs.listByAlbum(albumId);
  }

  /**
   * Abre un sobre. Requiere el header `Idempotency-Key` (anti doble cobro /
   * doble emisión ante doble-tap o reintento de red).
   */
  @Post("packs/:packId/open")
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  open(
    @Param("packId") packId: string,
    @CurrentUser() user: JwtPayload,
    @Headers("idempotency-key") idempotencyKey?: string,
  ) {
    if (!idempotencyKey || idempotencyKey.trim().length < 8) {
      throw new BadRequestException(
        "Falta el header Idempotency-Key (mínimo 8 caracteres)",
      );
    }
    return this.packs.openPack(user.sub, packId, idempotencyKey.trim());
  }
}
