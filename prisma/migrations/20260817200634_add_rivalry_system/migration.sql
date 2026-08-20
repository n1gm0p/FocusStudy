-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'RIVALRY_CHALLENGE';
ALTER TYPE "NotificationType" ADD VALUE 'RIVALRY_WON';
ALTER TYPE "NotificationType" ADD VALUE 'RIVALRY_LOST';
ALTER TYPE "NotificationType" ADD VALUE 'RIVALRY_DRAW';

-- CreateTable
CREATE TABLE "Rivalry" (
    "id" TEXT NOT NULL,
    "challengerId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "weekStart" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "winnerId" TEXT,

    CONSTRAINT "Rivalry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Rivalry_targetId_status_idx" ON "Rivalry"("targetId", "status");

-- CreateIndex
CREATE INDEX "Rivalry_challengerId_status_idx" ON "Rivalry"("challengerId", "status");

-- CreateIndex
CREATE INDEX "Rivalry_status_weekStart_idx" ON "Rivalry"("status", "weekStart");

-- CreateIndex
CREATE UNIQUE INDEX "Rivalry_challengerId_targetId_status_key" ON "Rivalry"("challengerId", "targetId", "status");

-- AddForeignKey
ALTER TABLE "Rivalry" ADD CONSTRAINT "Rivalry_challengerId_fkey" FOREIGN KEY ("challengerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rivalry" ADD CONSTRAINT "Rivalry_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
