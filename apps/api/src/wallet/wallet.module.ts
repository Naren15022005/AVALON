import { Module } from "@nestjs/common";
import { WalletService } from "./wallet.service";
import { WalletController } from "./wallet.controller";

/**
 * Módulo wallet: balances + ledger idempotente.
 * Exporta WalletService para que otros módulos (packs, marketplace, trading...)
 * compongan asientos dentro de sus propias transacciones.
 */
@Module({
  providers: [WalletService],
  controllers: [WalletController],
  exports: [WalletService],
})
export class WalletModule {}
