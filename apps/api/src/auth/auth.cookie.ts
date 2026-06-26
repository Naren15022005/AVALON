import type { Response } from "express";

/** Nombre de la cookie del refresh token. */
export const REFRESH_COOKIE = "avalon_refresh";

/** Escribe el refresh token en una cookie httpOnly (no accesible por JS). */
export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 días
  });
}

/** Borra la cookie del refresh (logout). */
export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, { path: "/api/auth" });
}
