import { IsInt, IsString, Min } from "class-validator";
import type { CreateListingDto as ICreateListingDto } from "@avalon/types";

export class CreateListingDto implements ICreateListingDto {
  @IsString()
  userStickerId!: string;

  @IsInt()
  @Min(1, { message: "El precio debe ser al menos 1 Corona" })
  priceCoronas!: number;
}
