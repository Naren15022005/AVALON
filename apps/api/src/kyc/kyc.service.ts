import { Injectable } from "@nestjs/common";
import { KycStatus } from "@avalon/db";
import { PrismaService } from "../common/prisma/prisma.service";

/**
 * KYC: verificación de identidad requerida antes de cualquier cashout.
 * En producción integraría un proveedor (Sumsub, Veriff...). Aquí el flujo es:
 * el usuario "envía" (PENDING) y un ADMIN aprueba (VERIFIED) o rechaza.
 */
@Injectable()
export class KycService {
  constructor(private readonly prisma: PrismaService) {}

  async getStatus(userId: string): Promise<{ kycStatus: KycStatus }> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    return { kycStatus: user.kycStatus };
  }

  /** El usuario envía su KYC a revisión. */
  async submit(userId: string): Promise<{ kycStatus: KycStatus }> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { kycStatus: KycStatus.PENDING },
    });
    return { kycStatus: KycStatus.PENDING };
  }

  /** ADMIN aprueba/rechaza el KYC. */
  async review(
    userId: string,
    decision: "VERIFIED" | "REJECTED",
  ): Promise<{ kycStatus: KycStatus }> {
    const status =
      decision === "VERIFIED" ? KycStatus.VERIFIED : KycStatus.REJECTED;
    await this.prisma.user.update({
      where: { id: userId },
      data: { kycStatus: status },
    });
    return { kycStatus: status };
  }
}
