-- AlterTable
ALTER TABLE "MatchProfile" ADD COLUMN     "age" INTEGER,
ADD COLUMN     "bio" TEXT,
ADD COLUMN     "dailyGoalHours" INTEGER,
ADD COLUMN     "isSetupComplete" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "studyLevel" TEXT;
