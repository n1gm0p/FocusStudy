-- Existing accounts already passed the old goal/companion gate.
UPDATE "User" SET "isOnboarded" = true WHERE "goal" IS NOT NULL;
