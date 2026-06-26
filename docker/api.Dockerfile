# ---- Build de la API (NestJS) en un monorepo pnpm ----
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

# ---- Dependencias ----
FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY packages/config/package.json ./packages/config/
COPY packages/types/package.json ./packages/types/
COPY packages/db/package.json ./packages/db/
COPY apps/api/package.json ./apps/api/
RUN pnpm install --frozen-lockfile || pnpm install

# ---- Build ----
FROM deps AS build
COPY . .
RUN pnpm --filter @avalon/db generate
RUN pnpm --filter @avalon/api build

# ---- Runtime ----
FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app /app
WORKDIR /app/apps/api
EXPOSE 3001
CMD ["node", "dist/main.js"]
