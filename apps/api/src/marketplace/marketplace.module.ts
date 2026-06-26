import { Module } from "@nestjs/common";
import { WalletModule } from "../wallet/wallet.module";
import { RewardsModule } from "../rewards/rewards.module";
import { MarketplaceService } from "./marketplace.service";
import { MarketplaceController } from "./marketplace.controller";

@Module({
  imports: [WalletModule, RewardsModule],
  providers: [MarketplaceService],
  controllers: [MarketplaceController],
  exports: [MarketplaceService],
})
export class MarketplaceModule {}
