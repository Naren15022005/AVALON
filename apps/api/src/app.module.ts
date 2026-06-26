import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { PrismaModule } from "./common/prisma/prisma.module";
import { RedisModule } from "./common/redis/redis.module";
import { HealthController } from "./common/health/health.controller";
import { AuthModule } from "./auth/auth.module";
import { UsersModule } from "./users/users.module";
import { WalletModule } from "./wallet/wallet.module";
import { AlbumsModule } from "./albums/albums.module";
import { OwnershipModule } from "./ownership/ownership.module";
import { PacksModule } from "./packs/packs.module";
import { TradingModule } from "./trading/trading.module";
import { MarketplaceModule } from "./marketplace/marketplace.module";
import { StorageModule } from "./storage/storage.module";
import { CreatorModule } from "./creator/creator.module";
import { ModerationModule } from "./moderation/moderation.module";
import { PaymentsModule } from "./payments/payments.module";
import { KycModule } from "./kyc/kyc.module";
import { CashoutModule } from "./cashout/cashout.module";
import { StoreModule } from "./store/store.module";
import { SponsorsModule } from "./sponsors/sponsors.module";
import { RewardsModule } from "./rewards/rewards.module";
import { SocialModule } from "./social/social.module";

@Module({
  imports: [
    // Carga .env del raíz del monorepo y de la app.
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ["../../.env", ".env"],
    }),
    // Rate limiting global: 100 req/min por defecto. Endpoints sensibles añaden
    // límites más estrictos con @Throttle (auth, apertura de sobres, webhook).
    // TODO(escalado): para multi-instancia, usar un ThrottlerStorage en Redis.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    PrismaModule,
    RedisModule,
    AuthModule,
    UsersModule,
    WalletModule,
    AlbumsModule,
    OwnershipModule,
    PacksModule,
    TradingModule,
    MarketplaceModule,
    StorageModule,
    CreatorModule,
    ModerationModule,
    PaymentsModule,
    KycModule,
    CashoutModule,
    StoreModule,
    SponsorsModule,
    RewardsModule,
    SocialModule,
  ],
  controllers: [HealthController],
  providers: [
    // Aplica el rate limiting a toda la app.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
