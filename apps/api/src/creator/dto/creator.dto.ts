import {
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class CreateUgcAlbumDto {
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

export class CreateUgcPackDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @IsInt()
  @Min(1)
  priceGemas!: number;

  @IsInt()
  @Min(1)
  stickerCount!: number;
}

export class AddUgcStickerDto {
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

  @IsInt()
  @Min(1) // UGC nunca ilimitado: supply mínimo 1
  totalSupply!: number;
}
