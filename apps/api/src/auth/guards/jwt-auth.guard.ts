import { Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

/** Guard que exige un JWT válido (estrategia "jwt"). */
@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {}
