import { IsEmail, IsString, MinLength } from "class-validator";
import type { LoginDto as ILoginDto } from "@avalon/types";

/** Validación del payload de login. */
export class LoginDto implements ILoginDto {
  @IsEmail({}, { message: "Email inválido" })
  email!: string;

  @IsString()
  @MinLength(1, { message: "La contraseña es obligatoria" })
  password!: string;
}
