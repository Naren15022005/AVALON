import { Test } from "@nestjs/testing";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../common/prisma/prisma.service";
import { TradingService } from "./trading.service";
import { WalletService } from "../wallet/wallet.service";
import { RewardsService } from "../rewards/rewards.service";
import { TradeExpiryQueue } from "./trade-expiry.queue";

/**
 * Test de INTEGRACIÓN del escrow de intercambios contra la BD real.
 * Verifica:
 *   - Crear bloquea (isLocked) ambos lados.
 *   - Una estampilla bloqueada no puede entrar en otro trade.
 *   - Aceptar intercambia el ownership y desbloquea.
 *   - Rechazar desbloquea sin cambiar de dueño.
 */
describe("TradingService (integración)", () => {
  let trading: TradingService;
  let prisma: PrismaService;

  let userA: string;
  let userB: string;
  let albumId: string;
  let usA: string; // UserSticker de A
  let usB: string; // UserSticker de B

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        TradingService,
        WalletService,
        RewardsService,
        PrismaService,
        // Stub de la cola: no programamos jobs reales en el test.
        { provide: TradeExpiryQueue, useValue: { schedule: async () => {} } },
      ],
    }).compile();

    prisma = moduleRef.get(PrismaService);
    trading = moduleRef.get(TradingService);
    await prisma.$connect();

    const a = await prisma.user.create({
      data: {
        email: `a-${randomUUID()}@x.io`,
        username: `a_${randomUUID().slice(0, 8)}`,
        passwordHash: "x",
      },
    });
    const b = await prisma.user.create({
      data: {
        email: `b-${randomUUID()}@x.io`,
        username: `b_${randomUUID().slice(0, 8)}`,
        passwordHash: "x",
      },
    });
    userA = a.id;
    userB = b.id;

    const album = await prisma.album.create({
      data: {
        title: `Trade Test ${randomUUID()}`,
        type: "OFFICIAL",
        status: "PUBLISHED",
        stickers: {
          create: [
            { name: "S1", imageUrl: "http://x/1", number: 1, rarity: "COMMON", weight: 1, totalSupply: 100 },
            { name: "S2", imageUrl: "http://x/2", number: 2, rarity: "RARE", weight: 1, totalSupply: 100 },
          ],
        },
      },
      include: { stickers: true },
    });
    albumId = album.id;

    const sA = await prisma.userSticker.create({
      data: { userId: userA, stickerId: album.stickers[0].id, serialNumber: 1 },
    });
    const sB = await prisma.userSticker.create({
      data: { userId: userB, stickerId: album.stickers[1].id, serialNumber: 1 },
    });
    usA = sA.id;
    usB = sB.id;
  });

  afterAll(async () => {
    await prisma.tradeItem.deleteMany({
      where: { userSticker: { sticker: { albumId } } },
    });
    await prisma.trade.deleteMany({
      where: { OR: [{ proposerId: userA }, { proposerId: userB }] },
    });
    await prisma.userSticker.deleteMany({
      where: { userId: { in: [userA, userB] } },
    });
    await prisma.sticker.deleteMany({ where: { albumId } });
    await prisma.album.deleteMany({ where: { id: albumId } });
    await prisma.user.deleteMany({ where: { id: { in: [userA, userB] } } });
    await prisma.$disconnect();
  });

  it("crear bloquea ambos lados y aceptar intercambia el ownership", async () => {
    const trade = await trading.create(userA, {
      receiverId: userB,
      proposerStickerIds: [usA],
      receiverStickerIds: [usB],
    });
    expect(trade.status).toBe("PENDING");

    // Ambas estampillas bloqueadas (escrow).
    const lockedA = await prisma.userSticker.findUniqueOrThrow({ where: { id: usA } });
    const lockedB = await prisma.userSticker.findUniqueOrThrow({ where: { id: usB } });
    expect(lockedA.isLocked).toBe(true);
    expect(lockedB.isLocked).toBe(true);

    // Una bloqueada no puede entrar en otro trade.
    await expect(
      trading.create(userA, {
        receiverId: userB,
        proposerStickerIds: [usA],
        receiverStickerIds: [usB],
      }),
    ).rejects.toBeDefined();

    // B acepta → se intercambian dueños y se desbloquean.
    await trading.accept(trade.id, userB);

    const afterA = await prisma.userSticker.findUniqueOrThrow({ where: { id: usA } });
    const afterB = await prisma.userSticker.findUniqueOrThrow({ where: { id: usB } });
    expect(afterA.userId).toBe(userB); // la de A ahora es de B
    expect(afterB.userId).toBe(userA); // la de B ahora es de A
    expect(afterA.isLocked).toBe(false);
    expect(afterB.isLocked).toBe(false);
  });

  it("rechazar desbloquea sin cambiar de dueño", async () => {
    // Tras el swap anterior: A posee usB, B posee usA.
    const trade = await trading.create(userA, {
      receiverId: userB,
      proposerStickerIds: [usB], // ahora de A
      receiverStickerIds: [usA], // ahora de B
    });
    await trading.reject(trade.id, userB);

    const t = await prisma.trade.findUniqueOrThrow({ where: { id: trade.id } });
    expect(t.status).toBe("REJECTED");

    const s1 = await prisma.userSticker.findUniqueOrThrow({ where: { id: usB } });
    const s2 = await prisma.userSticker.findUniqueOrThrow({ where: { id: usA } });
    expect(s1.isLocked).toBe(false);
    expect(s2.isLocked).toBe(false);
    expect(s1.userId).toBe(userA); // sin cambios
    expect(s2.userId).toBe(userB);
  });
});
