-- Keep the most recently seen membership when a user is in more than one room.
DELETE FROM "RoomParticipant" AS rp
WHERE EXISTS (
  SELECT 1
  FROM "RoomParticipant" AS newer
  WHERE newer."userId" = rp."userId"
    AND (
      newer."lastSeen" > rp."lastSeen"
      OR (
        newer."lastSeen" = rp."lastSeen"
        AND newer."joinedAt" > rp."joinedAt"
      )
      OR (
        newer."lastSeen" = rp."lastSeen"
        AND newer."joinedAt" = rp."joinedAt"
        AND newer."roomId" > rp."roomId"
      )
    )
);

-- CreateIndex
CREATE UNIQUE INDEX "RoomParticipant_userId_key" ON "RoomParticipant"("userId");
