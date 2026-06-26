import { Test } from "@nestjs/testing";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../common/prisma/prisma.service";
import { WalletService } from "../wallet/wallet.service";
import { MarketplaceService } from "./marketplace.service";
import { RewardsService } from "../rewards/rewards.service";

/**
 * Test de INTEGRACIÓN del marketplace contra la BD real. Verifica la lógica
 * monetaria: débito al comprador, fee del 7%, crédito al vendedor, transferencia
 * de ownership e idempotencia (sin doble cobro).
 */
describe("MarketplaceService (integración)", () => {
  let market: MarketplaceService;
  let wallet: WalletService;
  let prisma: PrismaService;

  let seller: string;
  let buyer: string;
  let albumId: string;
  let usId: string; // UserSticker del vendedor

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [MarketplaceService, WalletService, RewardsService, PrismaService],
    }).compile();
    prisma = moduleRef.get(PrismaService);
    wallet = moduleRef.get(WalletService);
    market = moduleRef.get(MarketplaceService);
    await prisma.$connect();

    const s = await prisma.user.create({
      data: {
        email: `s-${randomUUID()}@x.io`,
        username: `s_${randomUUID().slice(0, 8)}`,
        passwordHash: "x",
        wallet: { create: { coronasBalance: 0 } },
      },
    });
    const b = await prisma.user.create({
      data: {
        email: `b-${randomUUID()}@x.io`,
        username: `b_${randomUUID().slice(0, 8)}`,
        passwordHash: "x",
        wallet: { create: { coronasBalance: 1000 } }, // comprador con Coronas
      },
    });
    seller = s.id;
    buyer = b.id;

    const album = await prisma.album.create({
      data: {
        title: `Mkt Test ${randomUUID()}`,
        type: "OFFICIAL",
        status: "PUBLISHED",
        stickers: {
          create: [
            { name: "S1", imageUrl: "http://x/1", number: 1, rarity: "RARE", weight: 1, totalSupply: 100 },
            // Estampilla de relleno: evita que comprar S1 complete el álbum
            // (y dispare el bono por completar, que distorsionaría los balances).
            { name: "S0", imageUrl: "http://x/0", number: 9, rarity: "COMMON", weight: 1, totalSupply: 100 },
          ],
        },
      },
      include: { stickers: true },
    });
    albumId = album.id;
    const us = await prisma.userSticker.create({
      data: { userId: seller, stickerId: album.stickers[0].id, serialNumber: 1 },
    });
    usId = us.id;
  });

  afterAll(async () => {
    await prisma.listing.deleteMany({ where: { sellerId: seller } });
    await prisma.userSticker.deleteMany({
      where: { userId: { in: [seller, buyer] } },
    });
    const wallets = await prisma.wallet.findMany({
      where: { userId: { in: [seller, buyer] } },
    });
    await prisma.transaction.deleteMany({
      where: { walletId: { in: wallets.map((w) => w.id) } },
    });
    await prisma.sticker.deleteMany({ where: { albumId } });
    await prisma.wallet.deleteMany({ where: { userId: { in: [seller, buyer] } } });
    await prisma.album.deleteMany({ where: { id: albumId } });
    await prisma.user.deleteMany({ where: { id: { in: [seller, buyer] } } });
    await prisma.$disconnect();
  });

  it("compra: débito al comprador, fee 7%, crédito al vendedor, ownership transferido", async () => {
    const listing = await market.createListing(seller, {
      userStickerId: usId,
      priceCoronas: 100,
    });

    // La estampilla quedó bloqueada al listar.
    const locked = await prisma.userSticker.findUniqueOrThrow({ where: { id: usId } });
    expect(locked.isLocked).toBe(true);

    const key = `buy-${randomUUID()}`;
    const result = await market.buy(listing.id, buyer, key);

    // Fee 7% de 100 = 7; vendedor recibe 93.
    expect(result.fee).toBe(7);
    expect(result.pricePaid).toBe(100);

    const buyerBal = (await wallet.getBalance(buyer)).coronasBalance;
    const sellerBal = (await wallet.getBalance(seller)).coronasBalance;
    expect(buyerBal).toBe(900); // 1000 - 100
    expect(sellerBal).toBe(93); // 100 - 7

    // Ownership transferido y desbloqueado.
    const us = await prisma.userSticker.findUniqueOrThrow({ where: { id: usId } });
    expect(us.userId).toBe(buyer);
    expect(us.isLocked).toBe(false);

    // Listado marcado SOLD.
    const sold = await prisma.listing.findUniqueOrThrow({ where: { id: listing.id } });
    expect(sold.status).toBe("SOLD");

    // Idempotencia: reintentar la compra con la misma key no vuelve a cobrar.
    const replay = await market.buy(listing.id, buyer, key);
    expect(replay.coronasBalance).toBe(900);
    const buyerBal2 = (await wallet.getBalance(buyer)).coronasBalance;
    expect(buyerBal2).toBe(900);
  });

  it("rechaza compra con saldo insuficiente y revierte (estampilla sigue del vendedor)", async () => {
    // Nueva estampilla del vendedor, precio mayor que el saldo del comprador.
    const album = await prisma.album.findUniqueOrThrow({ where: { id: albumId } });
    const sticker = await prisma.sticker.create({
      data: {
        albumId: album.id,
        name: "S2",
        imageUrl: "http://x/2",
        number: 2,
        rarity: "EPIC",
        weight: 1,
        totalSupply: 100,
      },
    });
    const us = await prisma.userSticker.create({
      data: { userId: seller, stickerId: sticker.id, serialNumber: 1 },
    });
    const listing = await market.createListing(seller, {
      userStickerId: us.id,
      priceCoronas: 100000, // más de lo que tiene el comprador
    });

    await expect(
      market.buy(listing.id, buyer, `buy-${randomUUID()}`),
    ).rejects.toBeDefined();

    // Revertido: la estampilla sigue siendo del vendedor (aunque listada → bloqueada).
    const after = await prisma.userSticker.findUniqueOrThrow({ where: { id: us.id } });
    expect(after.userId).toBe(seller);
    const stillActive = await prisma.listing.findUniqueOrThrow({
      where: { id: listing.id },
    });
    expect(stillActive.status).toBe("ACTIVE");
  });
});
