import { Test } from "@nestjs/testing";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../common/prisma/prisma.service";
import { WalletService } from "../wallet/wallet.service";
import { PacksService } from "./packs.service";
import { RewardsService } from "../rewards/rewards.service";
import { PityService } from "./pity.service";
import { REDIS_CLIENT } from "../common/redis/redis.module";

/**
 * Test de INTEGRACIÓN del núcleo de apertura de sobres contra la BD real.
 * Verifica las dos reglas críticas del documento:
 *   1. El sorteo nunca excede totalSupply.
 *   2. Si no se puede mintear (supply agotado), se revierte el cobro de Gemas.
 * Y además la idempotencia (misma Idempotency-Key no duplica el efecto).
 *
 * Requiere PostgreSQL en marcha (DATABASE_URL). Usa un Redis en memoria (stub).
 */
describe("PacksService (integración)", () => {
  let packs: PacksService;
  let prisma: PrismaService;
  let wallet: WalletService;

  // IDs de lo creado para limpiar al final.
  let userId: string;
  let albumId: string;
  let stickerId: string;
  let packId: string;

  // Redis en memoria para el pity (no necesitamos un Redis real en el test).
  const mem = new Map<string, string>();
  const fakeRedis = {
    get: async (k: string) => mem.get(k) ?? null,
    set: async (k: string, v: string) => {
      mem.set(k, v);
      return "OK";
    },
    incr: async (k: string) => {
      const n = (parseInt(mem.get(k) ?? "0", 10) || 0) + 1;
      mem.set(k, String(n));
      return n;
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        PacksService,
        WalletService,
        PityService,
        RewardsService,
        PrismaService,
        { provide: REDIS_CLIENT, useValue: fakeRedis },
      ],
    }).compile();

    prisma = moduleRef.get(PrismaService);
    wallet = moduleRef.get(WalletService);
    packs = moduleRef.get(PacksService);
    await prisma.$connect();

    // Usuario + wallet con Gemas suficientes.
    const user = await prisma.user.create({
      data: {
        email: `test-${randomUUID()}@avalon.io`,
        username: `t_${randomUUID().slice(0, 8)}`,
        passwordHash: "x",
        wallet: { create: { gemasBalance: 1000 } },
      },
    });
    userId = user.id;

    // Álbum con UNA estampilla de supply muy limitado (2 copias).
    const album = await prisma.album.create({
      data: {
        title: `Test Album ${randomUUID()}`,
        type: "OFFICIAL",
        status: "PUBLISHED",
        stickers: {
          create: {
            name: "Única",
            imageUrl: "http://x/img.png",
            number: 1,
            rarity: "COMMON",
            weight: 1,
            totalSupply: 2,
          },
        },
        packs: {
          create: { name: "Sobre Test", priceGemas: 10, stickerCount: 1 },
        },
      },
      include: { stickers: true, packs: true },
    });
    albumId = album.id;
    stickerId = album.stickers[0].id;
    packId = album.packs[0].id;
  });

  afterAll(async () => {
    // Limpieza en orden de dependencias.
    await prisma.userSticker.deleteMany({ where: { userId } });
    const wal = await prisma.wallet.findUnique({ where: { userId } });
    if (wal) {
      await prisma.transaction.deleteMany({ where: { walletId: wal.id } });
    }
    await prisma.pack.deleteMany({ where: { albumId } });
    await prisma.sticker.deleteMany({ where: { albumId } });
    await prisma.wallet.deleteMany({ where: { userId } });
    await prisma.album.deleteMany({ where: { id: albumId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("nunca excede totalSupply y revierte el cobro cuando se agota", async () => {
    // Dos aperturas: agotan el supply (2 copias).
    await packs.openPack(userId, packId, `open-${randomUUID()}`);
    await packs.openPack(userId, packId, `open-${randomUUID()}`);

    const sticker = await prisma.sticker.findUniqueOrThrow({
      where: { id: stickerId },
    });
    expect(sticker.mintedCount).toBe(2); // exactamente el tope, nunca más

    const balanceBefore = (await wallet.getBalance(userId)).gemasBalance;

    // Tercera apertura: no hay supply → debe fallar.
    await expect(
      packs.openPack(userId, packId, `open-${randomUUID()}`),
    ).rejects.toBeDefined();

    // El supply sigue en 2 (no se pasó).
    const after = await prisma.sticker.findUniqueOrThrow({
      where: { id: stickerId },
    });
    expect(after.mintedCount).toBe(2);

    // Y el cobro se revirtió: el balance NO cambió.
    const balanceAfter = (await wallet.getBalance(userId)).gemasBalance;
    expect(balanceAfter).toBe(balanceBefore);
  });

  it("idempotencia: misma Idempotency-Key no duplica cobro ni minteo", async () => {
    // Reset del supply para esta prueba (devolvemos 1 copia disponible).
    await prisma.sticker.update({
      where: { id: stickerId },
      data: { totalSupply: 5 },
    });

    const key = `idem-${randomUUID()}`;
    const before = (await wallet.getBalance(userId)).gemasBalance;

    const first = await packs.openPack(userId, packId, key);
    const balanceAfterFirst = (await wallet.getBalance(userId)).gemasBalance;
    expect(balanceAfterFirst).toBe(before - 10); // cobrado una vez

    const second = await packs.openPack(userId, packId, key); // replay
    const balanceAfterSecond = (await wallet.getBalance(userId)).gemasBalance;

    // Mismo resultado, sin segundo cobro.
    expect(second.items[0].userStickerId).toBe(first.items[0].userStickerId);
    expect(balanceAfterSecond).toBe(balanceAfterFirst);

    // Solo existe una copia de esa apertura.
    const minted = await prisma.userSticker.count({
      where: { openingKey: key },
    });
    expect(minted).toBe(1);
  });
});
