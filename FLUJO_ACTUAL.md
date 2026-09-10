# Avalon — Flujo actual del proyecto

> Estado a **2026-06-26**. Las 8 fases del documento maestro **y** los bloques ejecutables sin dependencias externas del plan de resolución (1, 4, 6, 7, 8) están implementados y verificados. Build de monorepo en verde, **25 tests** pasando (18 integración + 7 e2e), la API monta **71 rutas** sin errores de arranque.

## Actualización — Plan de resolución (bloques sin externos)

Ejecutados sobre el núcleo de las 8 fases:

- **Bloque 1 — Seguridad del perímetro de dinero** ✅: webhook del PSP con **HMAC-SHA256 sobre raw body** + comparación en tiempo constante; **rate limiting** (throttler) en auth/apertura/webhook; **refresh tokens** rotatorios en cookie httpOnly + logout que revoca; **verificación de email** y **reset de contraseña**; **validación de subidas** (presigned POST con límite de tamaño + magic bytes). Verificado e2e.
- **Bloque 4 — Economía de creadores** ✅: **revenue share** (30%) en Coronas al creador por abrir sobres UGC (anti-wash), **sobres UGC** definidos por el creador, **bono por completar álbum** (topado, una vez), hook de moderación automática (stub). Tests de integración.
- **Bloque 6 — Monetización secundaria** ✅: **cosméticos** (sink de Gemas), **suscripciones** Premium/Studio Pro (con Gemas, 30 días) + **entitlements** (Studio Pro sube el límite de álbumes), **patrocinadores** B2B (admin). Verificado e2e.
- **Bloque 7 — Social** ✅: **perfiles públicos** con estadísticas y **logros derivados**, **leaderboards** (estampillas / álbumes completados), **feed** de actividad. Verificado e2e.
- **Bloque 8 — Calidad** ✅: **suite e2e** (supertest, 7 tests del flujo HTTP), **paginación** en marketplace, **scaffolding de i18n** (es/en).

Pendientes (requieren credenciales/infra externas): **Bloque 2** (Wompi real), **Bloque 3** (deploy/CI/VPS), **Bloque 5** (KYC real + payout real). El código de pagos/cashout queda cableado con TODOs marcando dónde entran.

---


---

## Índice

1. [Cómo está montado el proyecto](#1-cómo-está-montado-el-proyecto)
2. [Lo realizado, fase por fase](#2-lo-realizado-fase-por-fase)
3. [Modelo de datos actual](#3-modelo-de-datos-actual)
4. [Mapa de endpoints de la API](#4-mapa-de-endpoints-de-la-api)
5. [Cómo arrancar y probar](#5-cómo-arrancar-y-probar)
6. [Verificaciones ya hechas](#6-verificaciones-ya-hechas)
7. [Lo que falta por hacer](#7-lo-que-falta-por-hacer)

---

## 1. Cómo está montado el proyecto

Monorepo **Turborepo + pnpm**:

```
avalon/
├── apps/
│   ├── web/   # Next.js 15 (App Router, TailwindCSS, dark mode)
│   └── api/   # NestJS (Prisma, JWT, BullMQ, S3)
├── packages/
│   ├── types/   # DTOs + enums compartidos (compilado a dist, CJS)
│   ├── db/      # schema.prisma + cliente + seed
│   └── config/  # tsconfig / eslint / tailwind base
└── docker/      # docker-compose: postgres, redis, minio, api, web, nginx
```

**Stack:** Next.js 15 · NestJS · Prisma · PostgreSQL · Redis (cache + colas BullMQ) · MinIO (S3-compatible).

**Principios aplicados en todo el código:**
- Dinero y moneda en `Int` (unidad mínima), **nunca** `Float`.
- **Gemas** (compradas, no cobrables) y **Coronas** (cobrables) separadas desde la primera migración.
- Toda mutación de balance ocurre en la **misma transacción de BD** que el asiento en el ledger (`Transaction`).
- **Idempotencia** (header `Idempotency-Key`) en toda operación con efecto monetario.
- DTOs compartidos en `packages/types` → el front y el back comparten contrato y TypeScript avisa de roturas.
- Comentarios en español.

---

## 2. Lo realizado, fase por fase

### Fase 0 — Setup del monorepo ✅

- `pnpm-workspace.yaml`, `turbo.json`, `package.json` raíz con scripts (`build`, `dev`, `test`, `typecheck`).
- `packages/config`: `tsconfig.base/nest/next`, eslint base, **preset Tailwind con la paleta de rarezas** y glows.
- `packages/types`: enums (`UserRole`, `Currency`, `Rarity`, ...) como única fuente de verdad.
- `packages/db`: Prisma inicializado con el schema completo.
- `docker/docker-compose.yml` con postgres, redis, minio, api, web, nginx + Dockerfiles de api/web + config de nginx (reverse proxy `/api` → NestJS, resto → Next.js).
- `.env.example` con todas las variables.

### Fase 1 — Auth, Users y Wallet ✅

- **Auth:** registro y login con **argon2**, JWT, `JwtStrategy`, `JwtAuthGuard`, `RolesGuard` + decoradores `@Roles` y `@CurrentUser`.
- Al registrarse se crea el usuario **y su wallet** en la misma transacción.
- **Wallet + ledger idempotente:** helpers `creditGemas / debitGemas / creditCoronas / debitCoronas`. Cada uno, en una sola transacción de Prisma: comprueba la `Idempotency-Key` (si ya existe, devuelve el asiento previo sin duplicar), valida saldo (nunca negativo), actualiza el balance cacheado e inserta en `Transaction`.
- **Users:** perfil, estado KYC, y (añadido para trading) estampillas propias y de otro usuario.
- Tests unitarios del wallet: idempotencia, signos, saldo insuficiente, montos inválidos.

### Fase 2 — Álbumes, estampillas y colección ✅

- **Admin (rol ADMIN):** CRUD de álbumes oficiales (`DRAFT → PUBLISHED → ARCHIVED`), CRUD de estampillas con `rarity`, `weight`, `totalSupply`, `mintedCount`. No se puede publicar un álbum sin estampillas ni bajar el supply por debajo de lo emitido.
- **Lectura:** listar álbumes publicados; detalle con **todas** las estampillas marcando para el usuario actual `MISSING / OWNED / DUPLICATE` y el progreso `X/Y`.
- **Colección:** resumen por álbum del usuario (distintas poseídas / total).
- **Web:** Home (descubrir álbumes), página de detalle/colección (grid con `StickerCard`, faltantes en silueta, glow por rareza, barra de progreso), login/registro, navbar con sesión.

### Fase 3 — Sobres y apertura ✅

- Definición de sobres (`priceGemas`, `stickerCount`).
- **`openPack` en una sola transacción:** idempotencia → cobro de Gemas → por cada estampilla: candidatas con supply disponible, **selección ponderada por `weight`**, **incremento condicional atómico** de `mintedCount` (nunca excede `totalSupply` ni bajo concurrencia), creación de `UserSticker` con `serialNumber` y `openingKey`.
- **Pity system:** contador por usuario+álbum en Redis; garantiza una RARE+ cada 10 sobres.
- Idempotencia real: misma `Idempotency-Key` → devuelve el mismo resultado (vía `openingKey`), sin doble cobro.
- **Web:** pantalla de apertura full-screen, revelado uno a uno, flash + partículas en RARE+, resumen final con "NUEVA".

### Fase 4 — Intercambio P2P con escrow ✅

- Crear trade: **bloqueo atómico** (`isLocked`) de las estampillas de ambos lados; una bloqueada no puede entrar en otro trade ni listarse.
- Aceptar (receptor): intercambia el `userId` de cada estampilla y desbloquea, en una transacción.
- Rechazar / cancelar / expirar: desbloquea sin cambios.
- **Expiración automática** vía **BullMQ** (job retrasado por trade; worker idempotente).
- **Web:** página `/trades` (recibidos/enviados, dos columnas), modal de propuesta con búsqueda de usuario y selección de ambos lados.

### Fase 5 — Marketplace en Coronas ✅

- Crear/cancelar listado (bloquea la estampilla con el mismo patrón atómico).
- **Compra en una transacción:** débito de Coronas al comprador (`MARKET_BUY`), **fee del 7%** (`MARKET_FEE` a una wallet de plataforma para que el ledger cuadre), crédito al vendedor (`MARKET_SALE`, **primera fuente real de Coronas**), transferencia de ownership, listado `SOLD`. Con idempotencia (sub-claves por asiento).
- Búsqueda con filtros (álbum, rareza, precio).
- **Web:** página `/marketplace` con filtros, balance de Coronas, comprar, y **modal de venta**.

### Fase 6 — Avalon Studio (UGC) + Storage + Moderación ✅

- **Storage S3-compatible (MinIO/R2):** `presignUpload` genera URL firmada (PUT 5 min) + URL pública; el bucket se crea con política de lectura pública al arrancar.
- **Creator:** auto-alta a rol CREATOR (devuelve **token nuevo** con el rol actualizado), crear álbum UGC (`DRAFT`), añadir estampillas (supply mínimo 1), enviar a revisión (`PENDING_REVIEW`).
- **Moderación (ADMIN):** cola de `PENDING_REVIEW`, aprobar (`PUBLISHED`) o rechazar (`ARCHIVED`).
- **Web:** `/studio` (alta de creador, crear álbum, subir imagen real + datos de estampilla, enviar a revisión) y `/moderation` (cola admin).

### Fase 7 — Pagos (PSP), KYC y Cashout ✅

- **Pagos:** `checkout` crea una intención (Redis, TTL 1 h) y devuelve datos del PSP; **el webhook del PSP** (firmado) acredita las Gemas **solo al confirmarse el pago**, idempotente sobre el id de transacción del PSP, y alimenta el **pool de cashout**.
- **KYC:** `submit` (→ PENDING), revisión ADMIN (→ VERIFIED/REJECTED), consulta de estado.
- **Cashout:** requiere `kycStatus = VERIFIED`; al solicitar se **debitan (hold)** las Coronas; aplica spread del 10%; estados `PENDING → APPROVED → PAID`; **el pago nunca excede lo ingresado por venta de Gemas** (contadores `pool:received` / `pool:paidout` en Redis); el rechazo **reembolsa** las Coronas.
- **Web:** `/wallet` con balances separados, comprar Gemas, flujo KYC y solicitud de retiro + historial.

---

## 3. Modelo de datos actual

Tablas (Prisma / PostgreSQL): `User`, `Wallet`, `Transaction` (ledger inmutable), `Album`, `Sticker`, `UserSticker`, `Pack`, `Listing`, `Trade`, `TradeItem`, `CashoutRequest`.

**Desviaciones respecto al schema base del documento (justificadas):**
- `TradeItem.userStickerId` y `Listing.userStickerId`: se quitó el `@unique` global. Era permanente → una estampilla que hubiera estado en cualquier trade/listado no podría volver a intercambiarse/venderse **nunca**. Ahora es índice; la exclusividad simultánea se garantiza con `UserSticker.isLocked` + bloqueo atómico (`updateMany` condicional).
- `UserSticker.openingKey` (nuevo): agrupa las copias acuñadas en una apertura para el replay idempotente.
- Usuario de sistema `platform@avalon.system` con wallet que acumula `MARKET_FEE` (ledger balanceado).

Migraciones aplicadas: `init_auth_wallet_catalog`, `add_sticker_opening_key`, `relax_tradeitem_unique`, `relax_listing_unique`.

---

## 4. Mapa de endpoints de la API

Prefijo global `/api`.

| Módulo | Endpoints |
|---|---|
| auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| users | `GET /users/me`, `GET /users/me/stickers`, `GET /users/:username/partner` |
| wallet | `GET /wallet/balance`, `GET /wallet/transactions` |
| albums | `GET /albums`, `GET /albums/:id`, `POST/PATCH /albums...` (ADMIN), `POST /albums/:id/{publish,archive}`, `POST /albums/:id/stickers`, `PATCH /albums/stickers/:id` |
| collection | `GET /collection/me` |
| packs | `GET /albums/:albumId/packs`, `POST /packs/:packId/open` (Idempotency-Key) |
| trades | `GET /trades?box=`, `GET /trades/:id`, `POST /trades`, `POST /trades/:id/{accept,reject,cancel}` |
| marketplace | `GET /marketplace/listings`, `GET /marketplace/listings/:id`, `POST /marketplace/listings`, `DELETE /marketplace/listings/:id`, `POST /marketplace/listings/:id/buy` (Idempotency-Key) |
| storage | `POST /storage/presign` |
| creator | `POST /creator/enroll`, `GET /creator/albums`, `POST /creator/albums`, `POST /creator/albums/:id/stickers`, `POST /creator/albums/:id/submit` |
| moderation | `GET /moderation/queue`, `POST /moderation/albums/:id/{approve,reject}` (ADMIN) |
| payments | `POST /payments/gemas/checkout`, `POST /payments/webhook`, `GET /payments/pool` (ADMIN) |
| kyc | `GET /kyc/status`, `POST /kyc/submit`, `POST /kyc/review/:userId` (ADMIN) |
| cashout | `POST /cashout`, `GET /cashout/me`, `GET /cashout/queue` (ADMIN), `POST /cashout/:id/{approve,pay,reject}` (ADMIN) |
| health | `GET /health` |

---

## 5. Cómo arrancar y probar

```bash
# pnpm vive en C:\Users\alfon\AppData\Local\pnpm\bin (prefijar al PATH en Windows)
pnpm install
docker compose -f docker/docker-compose.yml up -d postgres redis minio
cp .env.example .env
pnpm --filter @avalon/db exec prisma migrate deploy
pnpm --filter @avalon/db exec tsx prisma/seed.ts   # admin@avalon.io / admin12345 + álbum demo
pnpm dev        # api :3001, web :3000
pnpm test       # tests de lógica monetaria
```

---

## 6. Verificaciones ya hechas

- **Build** del monorepo completo en verde (turbo: types, api, web).
- **15 tests** pasando: wallet (idempotencia/saldos), weighted-pick, y tests de **integración contra BD real** de packs (supply nunca excede, revierte cobro), trading (escrow + swap) y marketplace (fee, ownership, idempotencia, revert).
- **End-to-end vía API real** de cada fase: registro/login/401, álbumes + RolesGuard 403, apertura de sobre (cobro, serial, replay, 400 sin key), trade (swap A↔B, bloqueada→400), compra (fee 7%, ownership, SOLD→400), UGC (subida real a MinIO + aprobar→publicado), pagos (Gemas solo tras webhook, firma inválida→400), KYC gate→403, cashout (hold, spread 10%, pool, reembolso).
- API arranca montando **52 rutas** sin errores.

---

## 7. Lo que falta por hacer

> El núcleo de producto y la lógica económica están completos y probados. Lo pendiente es, sobre todo, **integraciones reales, monetización secundaria, endurecimiento y operativa**.

### 7.1 Integraciones externas reales (hoy simuladas)
- [ ] **PSP real (Wompi u otro):** crear la transacción real en el checkout, validar la **firma real** del webhook (hoy es un secreto compartido simple), manejar estados/reintentos/reembolsos del gateway, y la página de retorno tras el pago. Hoy `checkoutUrl` es una URL mock y el webhook se invoca a mano.
- [ ] **Payout real del cashout:** hoy `pay` solo marca `PAID` y descuenta del pool; falta ejecutar la transferencia real vía el PSP y conciliar.
- [ ] **Proveedor KYC real (Sumsub/Veriff):** hoy el ADMIN aprueba a mano; falta subida de documentos, verificación automática y webhooks del proveedor.
- [ ] **Moderación de imágenes (NSFW/IP):** hoy es 100% manual; falta detección automática (ej. Rekognition / modelo propio) y takedown por denuncia.

### 7.2 Economía de creadores (parcial)
- [ ] **Revenue share del creador:** los creadores pueden crear álbumes UGC, pero **todavía no ganan Coronas** cuando se abren sobres de sus álbumes o se venden sus estampillas. Falta definir y acreditar el % de revenue (faucet de Coronas financiado por la venta real de Gemas) — es el corazón de la capa 2 del producto.
- [ ] **Sobres para álbumes UGC:** hoy solo el seed crea un sobre para el álbum oficial; falta que el creador defina sobres y precios para su álbum.
- [ ] **Bonos por completar álbum** (premio topado en Coronas) — mencionado como faucet, no implementado.

### 7.3 Monetización secundaria (no iniciada)
- [ ] **Avalon Studio Pro:** suscripción de herramientas premium para creadores.
- [ ] **Cosméticos** (sink de Gemas) y **membresía premium** (cooldowns más rápidos, sin ads).
- [ ] **Álbumes patrocinados (B2B con marcas).**

### 7.4 Social y retención (fase 4 del producto, no iniciada)
- [ ] Leaderboards, perfiles públicos, feed social, logros.
- [ ] Apps móviles.

### 7.5 Endurecimiento y seguridad
- [ ] **Refresh tokens** y expiración/rotación (hoy solo access token de 7 días).
- [ ] **Verificación de email** y **reset de contraseña**.
- [ ] **Rate limiting** y protección anti-abuso (sobre todo en auth, apertura de sobres y webhook).
- [ ] Validación del `Content-Type`/tamaño real de las imágenes subidas (hoy se confía en el tipo declarado).
- [ ] Revisión de la **firma del webhook** con HMAC del cuerpo (no un secreto fijo en header).
- [ ] CORS, headers de seguridad y secretos gestionados fuera de `.env` en producción.

### 7.6 Calidad, tests y operativa
- [ ] **Tests e2e** (supertest) de los flujos completos y **tests del frontend** (hoy solo hay tests unitarios/integración de la lógica monetaria del backend).
- [ ] Verificar en vivo el **worker de expiración de trades** (la lógica está testeada; falta validar el temporizador BullMQ end-to-end con el proceso corriendo).
- [ ] **Construir y probar las imágenes Docker** de `api` y `web` (hoy solo se han levantado los contenedores de infraestructura; los Dockerfiles existen pero no se han buildeado).
- [ ] **CI/CD** (lint + typecheck + test + build en cada PR) y despliegue en el VPS con Nginx.
- [ ] Observabilidad: logging estructurado, métricas, alertas (sobre todo del pool de cashout y de la salud económica).
- [ ] **Migrar la config de Prisma** de `package.json#prisma` a `prisma.config.ts` (deprecado, avisará en Prisma 7).

### 7.7 Pulido de producto
- [ ] Imágenes/arte reales (hoy las estampillas demo usan placeholders).
- [ ] Estados de carga/errores más finos, paginación en marketplace y colección.
- [ ] Internacionalización (la UI está en español; falta i18n si se quiere alcance global).
- [ ] Mostrar el contador de pity y la rareza/serie en la UI de colección con más detalle.
