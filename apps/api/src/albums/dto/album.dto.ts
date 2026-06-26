import {
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

/** Crear álbum oficial (ADMIN). */
export class CreateAlbumDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  coverImageUrl?: string;
}

/** Editar álbum (ADMIN). */
export class UpdateAlbumDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  coverImageUrl?: string;
}

/** Crear estampilla dentro de un álbum (ADMIN). */
export class CreateStickerDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @IsUrl({ require_tld: false })
  imageUrl!: string;

  @IsInt()
  @Min(1)
  number!: number;

  @IsString()
  rarity!: string;

  @IsInt()
  @Min(1)
  weight!: number;

  // -1 = ilimitado (evitar en oficiales). Validamos >= -1.
  @IsInt()
  @Min(-1)
  totalSupply!: number;
}

/** Editar estampilla (ADMIN). */
export class UpdateStickerDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  imageUrl?: string;

  @IsOptional()
  @IsString()
  rarity?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  weight?: number;

  @IsOptional()
  @IsInt()
  @Min(-1)
  totalSupply?: number;
}
