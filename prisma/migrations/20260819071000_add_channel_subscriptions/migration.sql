-- Backfill Channel.handle from existing unique slugs, then add subscriptions.

ALTER TABLE "Channel" ADD COLUMN "handle" TEXT;

UPDATE "Channel" SET "handle" = "slug" WHERE "handle" IS NULL;

UPDATE "Channel"
SET "handle" = CONCAT('c-', LEFT("id", 8))
WHERE "handle" IS NULL OR "handle" = '';

CREATE UNIQUE INDEX "Channel_handle_key" ON "Channel"("handle");

ALTER TABLE "Channel" ALTER COLUMN "handle" SET NOT NULL;

CREATE TABLE "ChannelSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelSubscription_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ChannelSubscription_channelId_idx" ON "ChannelSubscription"("channelId");

CREATE UNIQUE INDEX "ChannelSubscription_userId_channelId_key" ON "ChannelSubscription"("userId", "channelId");

ALTER TABLE "ChannelSubscription" ADD CONSTRAINT "ChannelSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ChannelSubscription" ADD CONSTRAINT "ChannelSubscription_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "Channel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
