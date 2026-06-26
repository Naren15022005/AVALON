# Avalon

Plataforma global de álbumes de estampillas digitales (estilo Panini) con tres capas:
coleccionismo, economía de creadores (UGC) y marketplace + intercambio.

Monorepo **Turborepo + pnpm**: Next.js 15 (web) · NestJS (api) · Prisma · PostgreSQL · Redis · MinIO.

## Decisión arquitectónica clave: doble moneda

| Moneda | Entra por | Se gasta en | ¿Cashout? |
|---|---|---|---|
| **Gemas** | Compra con dinero real (PSP) | Sobres, cosméticos | ❌ Nunca |
| **Coronas** | Marketplace, revenue de creador, premios | Marketplace, retiro a dinero | ✅ Sí (con KYC) |

Lo aleatorio (sobres) se paga con Gemas, que **nunca** se convierten en efectivo → reduce el riesgo de lootbox. El cashout sale solo del pool financiado por ventas reales de Gemas (regla de oro: nunca se paga más de lo ingresado).

## Estructura

```
avalon/
├── apps/web   # Next.js 15 (App Router, Tailwind, dark mode)
├── apps/api   # NestJS (auth, wallet, albums, packs, trading, marketplace, creator, payments, kyc, cashout, moderation)
├── packages/types  # DTOs y enums compartidos (single source of truth)
├── packages/db     # schema.prisma + cliente
├── packages/config # tsconfig/eslint/tailwind base
└── docker/         # docker-compose (postgres, redis, minio, api, web, nginx)
```

## Requisitos

- Node 20+ (probado en Node 24), pnpm, Docker.

## Arranque en local

```bash
# 1. Dependencias
pnpm install

# 2. Infra (postgres, redis, minio)
docker compose -f docker/docker-compose.yml up -d postgres redis minio

# 3. Entorno
cp .env.example .env

# 4. Base de datos: migrar y sembrar datos demo
pnpm --filter @avalon/db exec prisma migrate deploy
pnpm --filter @avalon/db exec tsx prisma/seed.ts

# 5. Dev (api en :3001, web en :3000)
pnpm dev
```

El seed crea:
- Admin: `admin@avalon.io` / `admin12345` (1000 Gemas).
- Álbum oficial publicado **Avalon Origins** (12 estampillas + 1 sobre).

## Comandos

```bash
pnpm build       # build de todo el monorepo (turbo)
pnpm test        # tests (lógica monetaria: wallet, packs, trading, marketplace)
pnpm typecheck   # typecheck
pnpm --filter @avalon/db exec prisma studio   # explorar la BD
```

## Reglas de oro (no romper en producción)

- Balances en `Int` (unidad mínima), nunca `Float`.
- Gemas y Coronas separadas desde la primera migración.
- Idempotencia (`Idempotency-Key`) en: compra de Gemas, apertura de sobre, compra en marketplace, settlement de trade, cashout.
- Gemas se acreditan **solo tras el webhook confirmado** del PSP.
- KYC verificado antes de cualquier cashout.
- UGC pasa por moderación (`PENDING_REVIEW`) antes de publicarse.
- Estampillas `isLocked` no se pueden listar ni intercambiar en paralelo (bloqueo atómico).
- El cashout nunca paga más de lo ingresado por venta de Gemas.

## Fases implementadas

Todas (0–7): setup · auth/wallet · álbumes/colección · sobres+apertura (sorteo ponderado, pity, supply) · trading con escrow · marketplace en Coronas · Avalon Studio (UGC)+storage+moderación · pagos (PSP)+KYC+cashout.
