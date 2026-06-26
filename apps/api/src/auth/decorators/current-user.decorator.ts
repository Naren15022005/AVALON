import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { JwtPayload } from "@avalon/types";

/**
 * Inyecta el usuario autenticado (claims del JWT) en el handler.
 * Uso: `metodo(@CurrentUser() user: JwtPayload)`.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtPayload => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
