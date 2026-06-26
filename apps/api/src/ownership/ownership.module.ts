import { Module } from "@nestjs/common";
import { OwnershipService } from "./ownership.service";
import { OwnershipController } from "./ownership.controller";

@Module({
  providers: [OwnershipService],
  controllers: [OwnershipController],
  exports: [OwnershipService],
})
export class OwnershipModule {}
