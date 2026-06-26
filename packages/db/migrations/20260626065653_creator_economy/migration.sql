-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TxType" ADD VALUE 'CREATOR_REVENUE';
ALTER TYPE "TxType" ADD VALUE 'ALBUM_COMPLETION_REWARD';

-- AlterTable
ALTER TABLE "Album" ADD COLUMN     "revenueShareBps" INTEGER NOT NULL DEFAULT 3000;
