-- Rename DailyReflection.date (DATE) to civilDate (TEXT YYYY-MM-DD)
-- without dropping existing rows.

DROP INDEX "DailyReflection_userId_date_key";

ALTER TABLE "DailyReflection" ADD COLUMN "civilDate" TEXT;

UPDATE "DailyReflection"
SET "civilDate" = to_char("date", 'YYYY-MM-DD');

ALTER TABLE "DailyReflection" ALTER COLUMN "civilDate" SET NOT NULL;

ALTER TABLE "DailyReflection" DROP COLUMN "date";

CREATE UNIQUE INDEX "DailyReflection_userId_civilDate_key" ON "DailyReflection"("userId", "civilDate");
