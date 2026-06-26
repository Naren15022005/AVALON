import { Module } from "@nestjs/common";
import { RewardsModule } from "../rewards/rewards.module";
import { TradingService } from "./trading.service";
import { TradingController } from "./trading.controller";
import { TradeExpiryQueue } from "./trade-expiry.queue";
import { TradeExpiryWorker } from "./trade-expiry.worker";

@Module({
  imports: [RewardsModule],
  providers: [TradingService, TradeExpiryQueue, TradeExpiryWorker],
  controllers: [TradingController],
  exports: [TradingService],
})
export class TradingModule {}
