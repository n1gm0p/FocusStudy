-- Drop rivalry table and clean rivalry notifications.

DELETE FROM "Notification"
WHERE "type" IN ('RIVALRY_CHALLENGE', 'RIVALRY_WON', 'RIVALRY_LOST', 'RIVALRY_DRAW');

DROP TABLE IF EXISTS "Rivalry";

-- PostgreSQL cannot drop enum values in place; recreate NotificationType.
CREATE TYPE "NotificationType_new" AS ENUM (
  'FRIEND_REQUEST',
  'FRIEND_ACCEPTED',
  'NEW_FOLLOWER',
  'SQUAD_FROZEN_SLACKER',
  'SQUAD_FROZEN_JUDGE',
  'SQUAD_FORGIVEN',
  'SQUAD_DISSOLVED',
  'SQUAD_PARTNER_DELETED'
);

ALTER TABLE "Notification"
  ALTER COLUMN "type" TYPE "NotificationType_new"
  USING ("type"::text::"NotificationType_new");

DROP TYPE "NotificationType";

ALTER TYPE "NotificationType_new" RENAME TO "NotificationType";
