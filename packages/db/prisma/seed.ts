/**
 * Seed de Avalon. Crea:
 *  - Un usuario ADMIN (admin@avalon.io / admin12345) con wallet (1000 Gemas).
 *  - Un álbum oficial PUBLISHED "Avalon Origins" con 12 estampillas de rarezas variadas.
 *  - Un sobre estándar (para la Fase 3 de apertura).
 * Es idempotente: si ya existe el admin, no duplica.
 */
import * as argon2 from "argon2";
import { prisma, AlbumType, AlbumStatus, Rarity } from "../src/index.js";

const ADMIN_EMAIL = "admin@avalon.io";

// 12 estampillas de muestra con pesos coherentes con las rarezas del documento.
const STICKERS: {
  number: number;
  name: string;
  rarity: Rarity;
  weight: number;
  totalSupply: number;
}[] = [
  { number: 1, name: "Guardián del Lago", rarity: Rarity.COMMON, weight: 60, totalSupply: 10000 },
  { number: 2, name: "Caballero de Bruma", rarity: Rarity.COMMON, weight: 60, totalSupply: 10000 },
  { number: 3, name: "Arquera del Bosque", rarity: Rarity.COMMON, weight: 60, totalSupply: 10000 },
  { number: 4, name: "Heraldo de Piedra", rarity: Rarity.COMMON, weight: 60, totalSupply: 10000 },
  { number: 5, name: "Maga de Avalon", rarity: Rarity.RARE, weight: 25, totalSupply: 4000 },
  { number: 6, name: "Dragón Menor", rarity: Rarity.RARE, weight: 25, totalSupply: 4000 },
  { number: 7, name: "Centinela Rúnico", rarity: Rarity.RARE, weight: 25, totalSupply: 4000 },
  { number: 8, name: "Señor de las Tormentas", rarity: Rarity.EPIC, weight: 10, totalSupply: 1500 },
  { number: 9, name: "Reina de Cristal", rarity: Rarity.EPIC, weight: 10, totalSupply: 1500 },
  { number: 10, name: "Excalibur Despierta", rarity: Rarity.LEGENDARY, weight: 4, totalSupply: 400 },
  { number: 11, name: "El Rey Eterno", rarity: Rarity.LEGENDARY, weight: 4, totalSupply: 400 },
  { number: 12, name: "Avalon Primigenia", rarity: Rarity.SPECIAL, weight: 1, totalSupply: 100 },
];

function placeholderImage(seed: string): string {
  // Imagen de marcador hasta que haya assets reales (Fase 6 sube imágenes propias).
  return `https://picsum.photos/seed/${encodeURIComponent(seed)}/400/560`;
}

async function main() {
  console.log("🌱 Seed de Avalon…");

  // 1. Admin + wallet (idempotente).
  let admin = await prisma.user.findUnique({ where: { email: ADMIN_EMAIL } });
  if (!admin) {
    const passwordHash = await argon2.hash("admin12345");
    admin = await prisma.user.create({
      data: {
        email: ADMIN_EMAIL,
        username: "avalon_admin",
        passwordHash,
        role: "ADMIN",
        wallet: { create: { gemasBalance: 1000, coronasBalance: 0 } },
      },
    });
    console.log(`  ✔ Admin creado: ${ADMIN_EMAIL} / admin12345`);
  } else {
    console.log("  • Admin ya existía, se omite.");
  }

  // 2. Álbum oficial (idempotente por título).
  const title = "Avalon Origins";
  let album = await prisma.album.findFirst({ where: { title } });
  if (!album) {
    album = await prisma.album.create({
      data: {
        title,
        description:
          "La colección fundacional de Avalon: héroes, dragones y reliquias del reino.",
        coverImageUrl: placeholderImage("avalon-origins-cover"),
        type: AlbumType.OFFICIAL,
        status: AlbumStatus.PUBLISHED,
        stickers: {
          create: STICKERS.map((s) => ({
            name: s.name,
            number: s.number,
            rarity: s.rarity,
            weight: s.weight,
            totalSupply: s.totalSupply,
            imageUrl: placeholderImage(`avalon-${s.number}`),
          })),
        },
        packs: {
          create: {
            name: "Sobre Origins",
            priceGemas: 100,
            stickerCount: 5,
            isActive: true,
          },
        },
      },
    });
    console.log(
      `  ✔ Álbum "${title}" creado con ${STICKERS.length} estampillas + 1 sobre.`,
    );
  } else {
    console.log(`  • Álbum "${title}" ya existía, se omite.`);
  }

  // 3. Cosméticos de catálogo (sink de Gemas) — idempotente por nombre.
  const cosmetics = [
    { name: "Marco Dorado", type: "STICKER_FRAME" as const, priceGemas: 200 },
    { name: "Marco Holográfico", type: "STICKER_FRAME" as const, priceGemas: 500 },
    { name: "Tema Medianoche", type: "PROFILE_THEME" as const, priceGemas: 150 },
    { name: "Insignia Fundador", type: "PROFILE_BADGE" as const, priceGemas: 300 },
  ];
  for (const c of cosmetics) {
    const exists = await prisma.cosmetic.findFirst({ where: { name: c.name } });
    if (!exists) await prisma.cosmetic.create({ data: c });
  }
  console.log(`  ✔ ${cosmetics.length} cosméticos en catálogo.`);

  console.log("🌱 Seed completado.");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
