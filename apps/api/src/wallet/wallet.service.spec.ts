import { Test } from "@nestjs/testing";
import { BadRequestException } from "@nestjs/common";
import { Currency, TxType } from "@avalon/db";
import { WalletService } from "./wallet.service";
import { PrismaService } from "../common/prisma/prisma.service";

/**
 * Tests del ledger. Se mockea el cliente de transacción de Prisma para verificar
 * la lógica monetaria sin tocar la BD real. El foco principal es la IDEMPOTENCIA:
 * una misma idempotencyKey no debe duplicar el efecto.
 */
describe("WalletService", () => {
  let service: WalletService;
  let tx: {
    transaction: { findUnique: jest.Mock; create: jest.Mock };
    wallet: { findUnique: jest.Mock; update: jest.Mock; create: jest.Mock };
  };
  let prisma: { $transaction: jest.Mock };

  beforeEach(async () => {
    tx = {
      transaction: { findUnique: jest.fn(), create: jest.fn() },
      wallet: { findUnique: jest.fn(), update: jest.fn(), create: jest.fn() },
    };
    // $transaction ejecuta el callback con nuestro tx mockeado.
    prisma = { $transaction: jest.fn((cb: any) => cb(tx)) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        WalletService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = moduleRef.get(WalletService);
  });

  const baseParams = {
    userId: "u1",
    amount: 100,
    type: TxType.GEM_PURCHASE,
    idempotencyKey: "key-1",
  };

  it("acredita Gemas: actualiza balance e inserta en el ledger", async () => {
    tx.transaction.findUnique.mockResolvedValue(null);
    tx.wallet.findUnique.mockResolvedValue({
      id: "w1",
      gemasBalance: 0,
      coronasBalance: 0,
    });
    tx.transaction.create.mockResolvedValue({ id: "t1" });

    await service.creditGemas(baseParams);

    expect(tx.wallet.update).toHaveBeenCalledWith({
      where: { id: "w1" },
      data: { gemasBalance: 100 },
    });
    expect(tx.transaction.create).toHaveBeenCalledTimes(1);
    const createArg = tx.transaction.create.mock.calls[0][0].data;
    expect(createArg.amount).toBe(100); // crédito positivo
    expect(createArg.currency).toBe(Currency.GEMAS);
  });

  it("IDEMPOTENCIA: una idempotencyKey repetida no duplica el efecto", async () => {
    // La clave ya existe en el ledger → debe devolver el asiento previo
    // sin actualizar balance ni crear una nueva transacción.
    const previous = { id: "t-prev", amount: 100 };
    tx.transaction.findUnique.mockResolvedValue(previous);

    const result = await service.creditGemas(baseParams);

    expect(result).toBe(previous);
    expect(tx.wallet.update).not.toHaveBeenCalled();
    expect(tx.transaction.create).not.toHaveBeenCalled();
  });

  it("debita Gemas con signo negativo en el asiento", async () => {
    tx.transaction.findUnique.mockResolvedValue(null);
    tx.wallet.findUnique.mockResolvedValue({
      id: "w1",
      gemasBalance: 500,
      coronasBalance: 0,
    });
    tx.transaction.create.mockResolvedValue({ id: "t2" });

    await service.debitGemas({ ...baseParams, type: TxType.PACK_PURCHASE });

    expect(tx.wallet.update).toHaveBeenCalledWith({
      where: { id: "w1" },
      data: { gemasBalance: 400 },
    });
    expect(tx.transaction.create.mock.calls[0][0].data.amount).toBe(-100);
  });

  it("rechaza débitos con saldo insuficiente (sin dejar balance negativo)", async () => {
    tx.transaction.findUnique.mockResolvedValue(null);
    tx.wallet.findUnique.mockResolvedValue({
      id: "w1",
      gemasBalance: 50,
      coronasBalance: 0,
    });

    await expect(service.debitGemas(baseParams)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(tx.wallet.update).not.toHaveBeenCalled();
    expect(tx.transaction.create).not.toHaveBeenCalled();
  });

  it("rechaza montos no positivos o no enteros", async () => {
    await expect(
      service.creditGemas({ ...baseParams, amount: 0 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.creditGemas({ ...baseParams, amount: 1.5 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("acredita Coronas en la columna correcta", async () => {
    tx.transaction.findUnique.mockResolvedValue(null);
    tx.wallet.findUnique.mockResolvedValue({
      id: "w1",
      gemasBalance: 0,
      coronasBalance: 10,
    });
    tx.transaction.create.mockResolvedValue({ id: "t3" });

    await service.creditCoronas({ ...baseParams, type: TxType.MARKET_SALE });

    expect(tx.wallet.update).toHaveBeenCalledWith({
      where: { id: "w1" },
      data: { coronasBalance: 110 },
    });
    expect(tx.transaction.create.mock.calls[0][0].data.currency).toBe(
      Currency.CORONAS,
    );
  });
});
