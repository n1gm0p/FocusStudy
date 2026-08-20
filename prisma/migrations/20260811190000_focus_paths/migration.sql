-- CreateEnum
CREATE TYPE "StepType" AS ENUM ('READING', 'ACTION', 'FOCUS');

-- CreateTable
CREATE TABLE "FocusPath" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "coverIcon" TEXT NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FocusPath_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PathStep" (
    "id" TEXT NOT NULL,
    "pathId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "type" "StepType" NOT NULL,
    "durationMin" INTEGER,

    CONSTRAINT "PathStep_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FocusPath_slug_key" ON "FocusPath"("slug");

-- CreateIndex
CREATE INDEX "PathStep_pathId_order_idx" ON "PathStep"("pathId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "PathStep_pathId_order_key" ON "PathStep"("pathId", "order");

-- AddForeignKey
ALTER TABLE "PathStep" ADD CONSTRAINT "PathStep_pathId_fkey" FOREIGN KEY ("pathId") REFERENCES "FocusPath"("id") ON DELETE CASCADE ON UPDATE CASCADE;
