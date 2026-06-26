import { Module } from "@nestjs/common";
import { WalletModule } from "../wallet/wallet.module";
import { RewardsModule } from "../rewards/rewards.module";
import { PacksService } from "./packs.service";
import { PacksController } from "./packs.controller";
import { PityService } from "./pity.service";

@Module({
  imports: [WalletModule, RewardsModule],
  providers: [PacksService, PityService],
  controllers: [PacksController],
  exports: [PacksService],
})
export class PacksModule {}
