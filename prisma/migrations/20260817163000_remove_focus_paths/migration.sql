-- DropForeignKey
ALTER TABLE "PathStep" DROP CONSTRAINT "PathStep_pathId_fkey";

-- DropForeignKey
ALTER TABLE "UserPathProgress" DROP CONSTRAINT "UserPathProgress_pathId_fkey";

-- DropForeignKey
ALTER TABLE "UserPathProgress" DROP CONSTRAINT "UserPathProgress_userId_fkey";

-- DropForeignKey
ALTER TABLE "UserStepProgress" DROP CONSTRAINT "UserStepProgress_stepId_fkey";

-- DropForeignKey
ALTER TABLE "UserStepProgress" DROP CONSTRAINT "UserStepProgress_userPathId_fkey";

-- DropTable
DROP TABLE "FocusPath";

-- DropTable
DROP TABLE "PathStep";

-- DropTable
DROP TABLE "UserPathProgress";

-- DropTable
DROP TABLE "UserStepProgress";

-- DropEnum
DROP TYPE "StepType";
