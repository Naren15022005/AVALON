import type { UserRole, KycStatus } from "../enums";

/** Payload de registro. */
export interface RegisterDto {
  email: string;
  username: string;
  password: string;
}

/** Payload de login. */
export interface LoginDto {
  email: string;
  password: string;
}

/** Usuario público (nunca expone passwordHash). */
export interface PublicUser {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  kycStatus: KycStatus;
  createdAt: string;
}

/** Respuesta de auth: token + usuario. */
export interface AuthResponse {
  accessToken: string;
  user: PublicUser;
}

/** Claims que viajan dentro del JWT. */
export interface JwtPayload {
  sub: string; // userId
  email: string;
  role: UserRole;
}
