import { Module } from "@nestjs/common";
import { WalletModule } from "../wallet/wallet.module";
import { PaymentsModule } from "../payments/payments.module";
import { CashoutService } from "./cashout.service";
import { CashoutController } from "./cashout.controller";

@Module({
  imports: [WalletModule, PaymentsModule],
  providers: [CashoutService],
  controllers: [CashoutController],
  exports: [CashoutService],
})
export class CashoutModule {}
