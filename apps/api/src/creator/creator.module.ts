import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { StorageModule } from "../storage/storage.module";
import { StoreModule } from "../store/store.module";
import { CreatorService } from "./creator.service";
import { CreatorController } from "./creator.controller";

@Module({
  imports: [AuthModule, StorageModule, StoreModule],
  providers: [CreatorService],
  controllers: [CreatorController],
  exports: [CreatorService],
})
export class CreatorModule {}
