-- AlterTable
ALTER TABLE "FocusSession" ADD COLUMN "clientId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "FocusSession_clientId_key" ON "FocusSession"("clientId");
