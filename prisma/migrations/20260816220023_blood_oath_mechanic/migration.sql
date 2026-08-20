-- AlterTable
ALTER TABLE "Room" ADD COLUMN     "lastGraceDate" TEXT,
ADD COLUMN     "slackerId" TEXT,
ADD COLUMN     "squadStatus" TEXT NOT NULL DEFAULT 'ACTIVE';
