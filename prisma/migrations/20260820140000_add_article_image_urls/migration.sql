-- Migrate single imageUrl into imageUrls[], then drop the old column.
ALTER TABLE "Article" ADD COLUMN "imageUrls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "Article"
SET "imageUrls" = ARRAY["imageUrl"]
WHERE "imageUrl" IS NOT NULL AND "imageUrl" <> '';

ALTER TABLE "Article" DROP COLUMN "imageUrl";
