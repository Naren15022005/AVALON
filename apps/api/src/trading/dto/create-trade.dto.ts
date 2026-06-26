import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsString } from "class-validator";
import type { CreateTradeDto as ICreateTradeDto } from "@avalon/types";

/** Validación de la propuesta de intercambio. */
export class CreateTradeDto implements ICreateTradeDto {
  @IsString()
  receiverId!: string;

  @IsArray()
  @ArrayNotEmpty({ message: "Debes ofrecer al menos una estampilla" })
  @ArrayMaxSize(20)
  @IsString({ each: true })
  proposerStickerIds!: string[];

  @IsArray()
  @ArrayNotEmpty({ message: "Debes pedir al menos una estampilla" })
  @ArrayMaxSize(20)
  @IsString({ each: true })
  receiverStickerIds!: string[];
}
