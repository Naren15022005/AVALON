import { IsEmail, IsString, Matches, MaxLength, MinLength } from "class-validator";
import type { RegisterDto as IRegisterDto } from "@avalon/types";

/** Validación del payload de registro (class-validator). */
export class RegisterDto implements IRegisterDto {
  @IsEmail({}, { message: "Email inválido" })
  email!: string;

  @IsString()
  @MinLength(3, { message: "El username debe tener al menos 3 caracteres" })
  @MaxLength(24)
  @Matches(/^[a-zA-Z0-9_]+$/, {
    message: "El username solo admite letras, números y guion bajo",
  })
  username!: string;

  @IsString()
  @MinLength(8, { message: "La contraseña debe tener al menos 8 caracteres" })
  @MaxLength(72) // límite de argon2/bcrypt
  password!: string;
}
