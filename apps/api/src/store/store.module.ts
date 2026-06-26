import { Module } from "@nestjs/common";
import { WalletModule } from "../wallet/wallet.module";
import { StoreService } from "./store.service";
import { StoreController } from "./store.controller";
import { EntitlementsService } from "./entitlements.service";

@Module({
  imports: [WalletModule],
  providers: [StoreService, EntitlementsService],
  controllers: [StoreController],
  exports: [EntitlementsService],
})
export class StoreModule {}
