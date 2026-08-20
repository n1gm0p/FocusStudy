/**
 * Room authorization for realtime join.
 * Public body-doubling rooms are open. Focus Squads require SquadMembership.
 */

import { prisma } from "@/lib/prisma";

export type RoomAuthResult =
  | {
      ok: true;
      room: { id: string; slug: string; name: string };
    }
  | { ok: false; error: "ROOM_NOT_FOUND" | "FORBIDDEN" };

export async function authorizeRoomJoin(
  roomId: string,
  userId: string,
): Promise<RoomAuthResult> {
  if (!roomId || typeof roomId !== "string") {
    return { ok: false, error: "ROOM_NOT_FOUND" };
  }

  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: { id: true, slug: true, name: true, isSquad: true },
  });

  if (!room) {
    return { ok: false, error: "ROOM_NOT_FOUND" };
  }

  if (room.isSquad) {
    const membership = await prisma.squadMembership.findFirst({
      where: { userId, roomId: room.id },
      select: { id: true },
    });

    if (!membership) {
      return { ok: false, error: "FORBIDDEN" };
    }
  }

  return { ok: true, room: { id: room.id, slug: room.slug, name: room.name } };
}
