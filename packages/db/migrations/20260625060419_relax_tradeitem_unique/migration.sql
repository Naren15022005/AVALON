-- DropIndex
DROP INDEX "TradeItem_userStickerId_key";

-- CreateIndex
CREATE INDEX "TradeItem_userStickerId_idx" ON "TradeItem"("userStickerId");
