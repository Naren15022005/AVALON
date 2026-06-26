import { SetMetadata } from "@nestjs/common";
import type { UserRole } from "@avalon/types";

export const ROLES_KEY = "roles";

/**
 * Restringe un endpoint a ciertos roles.
 * Uso: `@Roles("ADMIN")` junto a `@UseGuards(JwtAuthGuard, RolesGuard)`.
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
