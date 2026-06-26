import { Test } from "@nestjs/testing";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../common/prisma/prisma.service";
import { WalletService } from "../wallet/wallet.service";
import { RewardsService } from "./rewards.service";

/**
 * Test de integración de los faucets de Coronas (revenue share + bono por
 * completar álbum) contra la BD real.
 */
describe("RewardsService (integración)", () => {
  let rewards: RewardsService;
  let wallet: WalletService;
  let prisma: PrismaService;

  let creator: string;
  let buyer: string;
  let ugcAlbum: string;
  let officialAlbum: string;
  let stickerIds: string[] = [];

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      providers: [RewardsService, WalletService, PrismaService],
    }).compile();
    prisma = mod.get(PrismaService);
    wallet = mod.get(WalletService);
    rewards = mod.get(RewardsService);
    await prisma.$connect();

    const c = await prisma.user.create({
      data: {
        email: `c-${randomUUID()}@x.io`,
        username: `c_${randomUUID().slice(0, 8)}`,
        passwordHash: "x",
        wallet: { create: {} },
      },
    });
    const b = await prisma.user.create({
      data: {
        email: `b-${randomUUID()}@x.io`,
        username: `b_${randomUUID().slice(0, 8)}`,
        passwordHash: "x",
        wallet: { create: {} },
      },
    });
    creator = c.id;
    buyer = b.id;

    const ugc = await prisma.album.create({
      data: {
        title: `UGC ${randomUUID()}`,
        type: "UGC",
        status: "PUBLISHED",
        creatorId: creator,
        revenueShareBps: 3000, // 30%
        stickers: {
          create: [
            { name: "A", imageUrl: "http://x/a", number: 1, rarity: "COMMON", weight: 1, totalSupply: 100 },
            { name: "B", imageUrl: "http://x/b", number: 2, rarity: "RARE", weight: 1, totalSupply: 100 },
          ],
        },
      },
      include: { stickers: true },
    });
    ugcAlbum = ugc.id;
    stickerIds = ugc.stickers.map((s) => s.id);

    const off = await prisma.album.create({
      data: { title: `OFF ${randomUUID()}`, type: "OFFICIAL", status: "PUBLISHED" },
    });
    officialAlbum = off.id;
  });

  afterAll(async () => {
    await prisma.userSticker.deleteMany({ where: { userId: { in: [creator, buyer] } } });
    const ws = await prisma.wallet.findMany({ where: { userId: { in: [creator, buyer] } } });
    await prisma.transaction.deleteMany({ where: { walletId: { in: ws.map((w) => w.id) } } });
    await prisma.sticker.deleteMany({ where: { albumId: { in: [ugcAlbum, officialAlbum] } } });
    await prisma.wallet.deleteMany({ where: { userId: { in: [creator, buyer] } } });
    await prisma.album.deleteMany({ where: { id: { in: [ugcAlbum, officialAlbum] } } });
    await prisma.user.deleteMany({ where: { id: { in: [creator, buyer] } } });
    await prisma.$disconnect();
  });

  it("revenue share: 30% de las Gemas → Coronas al creador (no si compra el propio creador)", async () => {
    await prisma.$transaction((tx) =>
      rewards.payCreatorRevenue(tx, {
        albumId: ugcAlbum,
        buyerId: buyer,
        gemasSpent: 100,
        idempotencyKey: `rev-${randomUUID()}`,
      }),
    );
    expect((await wallet.getBalance(creator)).coronasBalance).toBe(30);

    // El creador abre su propio sobre → no se paga revenue (anti-wash).
    const paid = await prisma.$transaction((tx) =>
      rewards.payCreatorRevenue(tx, {
        albumId: ugcAlbum,
        buyerId: creator,
        gemasSpent: 100,
        idempotencyKey: `rev-${randomUUID()}`,
      }),
    );
    expect(paid).toBe(0);
  });

  it("álbum oficial no paga revenue (no tiene creador)", async () => {
    const paid = await prisma.$transaction((tx) =>
      rewards.payCreatorRevenue(tx, {
        albumId: officialAlbum,
        buyerId: buyer,
        gemasSpent: 100,
        idempotencyKey: `rev-${randomUUID()}`,
      }),
    );
    expect(paid).toBe(0);
  });

  it("bono por completar álbum: se paga una sola vez", async () => {
    // El buyer aún no tiene todas → sin bono.
    const before = await prisma.$transaction((tx) =>
      rewards.checkAlbumCompletion(tx, buyer, ugcAlbum),
    );
    expect(before).toBe(false);

    // Le damos las 2 estampillas distintas del álbum.
    await prisma.userSticker.createMany({
      data: stickerIds.map((sid, i) => ({
        userId: buyer,
        stickerId: sid,
        serialNumber: i + 1,
      })),
    });

    const coronasBefore = (await wallet.getBalance(buyer)).coronasBalance;
    const awarded = await prisma.$transaction((tx) =>
      rewards.checkAlbumCompletion(tx, buyer, ugcAlbum),
    );
    expect(awarded).toBe(true);
    expect((await wallet.getBalance(buyer)).coronasBalance).toBe(
      coronasBefore + 100,
    );

    // Segunda vez → no vuelve a pagar (idempotente).
    const again = await prisma.$transaction((tx) =>
      rewards.checkAlbumCompletion(tx, buyer, ugcAlbum),
    );
    expect(again).toBe(false);
    expect((await wallet.getBalance(buyer)).coronasBalance).toBe(
      coronasBefore + 100,
    );
  });
});
