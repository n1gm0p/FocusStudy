-- Rename DailyReflection.civilDate → localDate without dropping rows.

ALTER TABLE "DailyReflection" RENAME COLUMN "civilDate" TO "localDate";

ALTER INDEX "DailyReflection_userId_civilDate_key" RENAME TO "DailyReflection_userId_localDate_key";
