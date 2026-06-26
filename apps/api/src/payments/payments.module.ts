import { Module } from "@nestjs/common";
import { WalletModule } from "../wallet/wallet.module";
import { PaymentsService } from "./payments.service";
import { PaymentsController } from "./payments.controller";
import { CashoutPoolService } from "./cashout-pool.service";

/**
 * Módulo de pagos. Exporta CashoutPoolService para que el módulo de cashout
 * comparta el mismo pool (regla de oro de la economía).
 */
@Module({
  imports: [WalletModule],
  providers: [PaymentsService, CashoutPoolService],
  controllers: [PaymentsController],
  exports: [CashoutPoolService],
})
export class PaymentsModule {}
