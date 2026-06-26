import { Module } from "@nestjs/common";
import { WalletModule } from "../wallet/wallet.module";
import { RewardsService } from "./rewards.service";

@Module({
  imports: [WalletModule],
  providers: [RewardsService],
  exports: [RewardsService],
})
export class RewardsModule {}
