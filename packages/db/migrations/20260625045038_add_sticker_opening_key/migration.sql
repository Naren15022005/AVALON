-- AlterTable
ALTER TABLE "UserSticker" ADD COLUMN     "openingKey" TEXT;

-- CreateIndex
CREATE INDEX "UserSticker_openingKey_idx" ON "UserSticker"("openingKey");
