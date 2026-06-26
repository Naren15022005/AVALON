import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UseGuards,
} from "@nestjs/common";
import { IsIn, IsOptional, IsString } from "class-validator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { StorageService } from "./storage.service";

const ALLOWED = ["image/png", "image/jpeg", "image/webp", "image/gif"];

class PresignDto {
  @IsString()
  @IsIn(ALLOWED, { message: "Tipo de imagen no permitido" })
  contentType!: string;

  @IsOptional()
  @IsString()
  folder?: string;
}

@Controller("storage")
@UseGuards(JwtAuthGuard)
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  /** Devuelve una URL firmada para subir una imagen directamente al storage. */
  @Post("presign")
  presign(@Body() dto: PresignDto) {
    if (!ALLOWED.includes(dto.contentType)) {
      throw new BadRequestException("Tipo de imagen no permitido");
    }
    return this.storage.presignUpload(dto.contentType, dto.folder);
  }
}
