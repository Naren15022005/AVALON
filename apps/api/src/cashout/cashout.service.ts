import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { CashoutStatus, KycStatus, TxType } from "@avalon/db";
import type { CashoutDto } from "@avalon/types";
import { PrismaService } from "../common/prisma/prisma.service";
import { WalletService } from "../wallet/wallet.service";
import { CashoutPoolService } from "../payments/cashout-pool.service";
import { coronasToFiatCents } from "../payments/economy";

@Injectable()
export class CashoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly pool: CashoutPoolService,
  ) {}

  /**
   * Solicita un retiro. Requiere KYC verificado. Las Coronas se DEBITAN al
   * solicitar (hold); si se rechaza, se reembolsan. Todo en una transacción.
   */
  async request(userId: string, amountCoronas: number): Promise<CashoutDto> {
    if (!Number.isInteger(amountCoronas) || amountCoronas <= 0) {
      throw new BadRequestException("Cantidad inválida");
    }
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    if (user.kycStatus !== KycStatus.VERIFIED) {
      throw new ForbiddenException(
        "Debes verificar tu identidad (KYC) antes de retirar",
      );
    }

    const amountFiat = coronasToFiatCents(amountCoronas);

    const cashout = await this.prisma.$transaction(async (tx) => {
      const created = await tx.cashoutRequest.create({
        data: {
          userId,
          amountCoronas,
          amountFiat,
          status: CashoutStatus.PENDING,
        },
      });
      // Hold: debitar las Coronas ya (evita doble gasto mientras se procesa).
      await this.wallet.debitCoronas(
        {
          userId,
          amount: amountCoronas,
          type: TxType.CASHOUT,
          idempotencyKey: `cashout-hold:${created.id}`,
          referenceId: created.id,
        },
        tx,
      );
      return created;
    });

    return this.toDto(cashout);
  }

  /** ADMIN aprueba (PENDING → APPROVED). */
  async approve(id: string): Promise<CashoutDto> {
    const c = await this.load(id, CashoutStatus.PENDING);
    const updated = await this.prisma.cashoutRequest.update({
      where: { id },
      data: { status: CashoutStatus.APPROVED },
    });
    return this.toDto(updated);
  }

  /**
   * ADMIN ejecuta el pago (APPROVED → PAID). Aquí el PSP haría el payout real.
   * Regla de oro: el pool nunca paga más de lo ingresado por venta de Gemas.
   */
  async pay(id: string): Promise<CashoutDto> {
    const c = await this.load(id, CashoutStatus.APPROVED);
    if (!(await this.pool.canPay(c.amountFiat))) {
      throw new BadRequestException(
        "Fondos insuficientes en el pool de cashout (no se puede pagar más de lo ingresado)",
      );
    }
    const updated = await this.prisma.cashoutRequest.update({
      where: { id },
      data: { status: CashoutStatus.PAID },
    });
    await this.pool.addPaidOut(c.amountFiat);
    return this.toDto(updated);
  }

  /** ADMIN rechaza (PENDING/APPROVED → REJECTED) y reembolsa las Coronas. */
  async reject(id: string): Promise<CashoutDto> {
    const c = await this.prisma.cashoutRequest.findUnique({ where: { id } });
    if (!c) throw new NotFoundException("Solicitud no encontrada");
    if (c.status !== CashoutStatus.PENDING && c.status !== CashoutStatus.APPROVED) {
      throw new BadRequestException("La solicitud no se puede rechazar");
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      // Reembolsar el hold de Coronas.
      await this.wallet.creditCoronas(
        {
          userId: c.userId,
          amount: c.amountCoronas,
          type: TxType.CASHOUT,
          idempotencyKey: `cashout-refund:${c.id}`,
          referenceId: c.id,
        },
        tx,
      );
      return tx.cashoutRequest.update({
        where: { id },
        data: { status: CashoutStatus.REJECTED },
      });
    });
    return this.toDto(updated);
  }

  async listMine(userId: string): Promise<CashoutDto[]> {
    const rows = await this.prisma.cashoutRequest.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => this.toDto(r));
  }

  async queue(): Promise<CashoutDto[]> {
    const rows = await this.prisma.cashoutRequest.findMany({
      where: {
        status: { in: [CashoutStatus.PENDING, CashoutStatus.APPROVED] },
      },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((r) => this.toDto(r));
  }

  private async load(id: string, expected: CashoutStatus) {
    const c = await this.prisma.cashoutRequest.findUnique({ where: { id } });
    if (!c) throw new NotFoundException("Solicitud no encontrada");
    if (c.status !== expected) {
      throw new BadRequestException(
        `La solicitud no está en estado ${expected} (actual: ${c.status})`,
      );
    }
    return c;
  }

  private toDto(c: {
    id: string;
    amountCoronas: number;
    amountFiat: number;
    status: CashoutStatus;
    createdAt: Date;
  }): CashoutDto {
    return {
      id: c.id,
      amountCoronas: c.amountCoronas,
      amountFiatCents: c.amountFiat,
      status: c.status,
      createdAt: c.createdAt.toISOString(),
    };
  }
}
