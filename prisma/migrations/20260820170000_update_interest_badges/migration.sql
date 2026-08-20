-- Replace InterestBadge enum with broader academic/professional tags.
CREATE TYPE "InterestBadge_new" AS ENUM (
  'STEM',
  'Medicine',
  'Humanities',
  'Arts',
  'Languages',
  'Law',
  'Admissions',
  'Exams',
  'Research',
  'Writing',
  'Coding',
  'Design'
);

ALTER TABLE "User" ALTER COLUMN "interest" DROP DEFAULT;

ALTER TABLE "User"
  ALTER COLUMN "interest" TYPE TEXT
  USING (
    CASE "interest"::text
      WHEN 'CODING' THEN 'Coding'
      WHEN 'STUDY' THEN 'Research'
      WHEN 'LANGUAGES' THEN 'Languages'
      WHEN 'DESIGN' THEN 'Design'
      WHEN 'WRITING' THEN 'Writing'
      ELSE NULL
    END
  );

DROP TYPE "InterestBadge";

ALTER TYPE "InterestBadge_new" RENAME TO "InterestBadge";

ALTER TABLE "User"
  ALTER COLUMN "interest" TYPE "InterestBadge"
  USING ("interest"::"InterestBadge");

-- Drop legacy matchmaking tags that are no longer in the catalog.
UPDATE "MatchProfile"
SET "tags" = COALESCE(
  (
    SELECT ARRAY_AGG(tag)
    FROM UNNEST("tags") AS tag
    WHERE tag IN (
      'STEM',
      'Medicine',
      'Humanities',
      'Arts',
      'Languages',
      'Law',
      'Admissions',
      'Exams',
      'Research',
      'Writing',
      'Coding',
      'Design'
    )
  ),
  ARRAY[]::TEXT[]
);
