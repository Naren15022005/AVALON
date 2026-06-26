import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { JwtPayload, Rarity } from "@avalon/types";
import { MarketplaceService } from "./marketplace.service";
import { CreateListingDto } from "./dto/create-listing.dto";

@Controller("marketplace")
@UseGuards(JwtAuthGuard)
export class MarketplaceController {
  constructor(private readonly market: MarketplaceService) {}

  /** Buscar listados activos con filtros opcionales. */
  @Get("listings")
  browse(
    @Query("albumId") albumId?: string,
    @Query("rarity") rarity?: string,
    @Query("minPrice") minPrice?: string,
    @Query("maxPrice") maxPrice?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ) {
    return this.market.browse({
      albumId: albumId || undefined,
      rarity: (rarity as Rarity) || undefined,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  @Get("listings/:id")
  detail(@Param("id") id: string) {
    return this.market.getById(id);
  }

  @Post("listings")
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateListingDto) {
    return this.market.createListing(user.sub, dto);
  }

  @Delete("listings/:id")
  cancel(@Param("id") id: string, @CurrentUser() user: JwtPayload) {
    return this.market.cancelListing(id, user.sub);
  }

  /** Comprar un listado. Requiere Idempotency-Key (anti doble cobro). */
  @Post("listings/:id/buy")
  buy(
    @Param("id") id: string,
    @CurrentUser() user: JwtPayload,
    @Headers("idempotency-key") idempotencyKey?: string,
  ) {
    if (!idempotencyKey || idempotencyKey.trim().length < 8) {
      throw new BadRequestException(
        "Falta el header Idempotency-Key (mínimo 8 caracteres)",
      );
    }
    return this.market.buy(id, user.sub, idempotencyKey.trim());
  }
}
