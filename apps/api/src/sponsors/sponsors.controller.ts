import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { IsOptional, IsString, MinLength } from "class-validator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { UserRole } from "@avalon/types";
import type { Album, Sponsor } from "@avalon/db";
import { PrismaService } from "../common/prisma/prisma.service";

class CreateSponsorDto {
  @IsString() @MinLength(2) name!: string;
  @IsOptional() @IsString() logoUrl?: string;
}
class AttachDto {
  @IsString() albumId!: string;
}

/**
 * Patrocinadores (álbumes B2B con marca). Gestión solo por ADMIN: crear marca
 * y vincularla a un álbum oficial.
 */
@Controller("sponsors")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class SponsorsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(): Promise<Sponsor[]> {
    return this.prisma.sponsor.findMany({ orderBy: { createdAt: "desc" } });
  }

  @Post()
  create(@Body() dto: CreateSponsorDto): Promise<Sponsor> {
    return this.prisma.sponsor.create({
      data: { name: dto.name, logoUrl: dto.logoUrl ?? null },
    });
  }

  /** Vincula un patrocinador a un álbum. */
  @Post(":id/attach")
  attach(@Param("id") id: string, @Body() dto: AttachDto): Promise<Album> {
    return this.prisma.album.update({
      where: { id: dto.albumId },
      data: { sponsorId: id },
    });
  }
}
