-- Rename the free-form display name into a unique login handle.
ALTER TABLE "User" RENAME COLUMN "name" TO "username";

-- Existing handles are normalised so the unique index is case-insensitive.
UPDATE "User" SET "username" = lower("username");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
