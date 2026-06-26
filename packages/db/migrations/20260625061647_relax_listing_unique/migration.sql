-- DropIndex
DROP INDEX "Listing_userStickerId_key";

-- CreateIndex
CREATE INDEX "Listing_userStickerId_idx" ON "Listing"("userStickerId");
