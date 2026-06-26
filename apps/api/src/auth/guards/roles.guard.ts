import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { JwtPayload, UserRole } from "@avalon/types";
import { ROLES_KEY } from "../decorators/roles.decorator";

/**
 * Comprueba que el usuario autenticado tenga uno de los roles requeridos.
 * Debe ir DESPUÉS de JwtAuthGuard para que `request.user` exista.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required || required.length === 0) return true;

    const user = context.switchToHttp().getRequest().user as
      | JwtPayload
      | undefined;
    if (!user || !required.includes(user.role)) {
      throw new ForbiddenException("No tienes permisos para esta acción");
    }
    return true;
  }
}
