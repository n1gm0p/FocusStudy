import { connection } from "next/server";

import { getSquadDojo, type SquadDojo } from "@/features/squads/get-dojo";
import { findMembership } from "@/features/squads/repository";

import {
  findRoomBySlug,
  getRoomState,
  type RoomState,
} from "./repository";

export type { RoomState };
export type { SquadDojo };

export type RoomPageResult =
  | { kind: "public"; room: RoomState }
  | { kind: "squad"; dojo: SquadDojo };

export async function getRoomPage(
  slug: string,
  viewerId: string,
): Promise<RoomPageResult | null> {
  await connection();

  const normalized = slug.trim().toLowerCase();

  if (!normalized) {
    return null;
  }

  const room = await findRoomBySlug(normalized);

  if (!room) {
    return null;
  }

  if (room.isSquad) {
    const membership = await findMembership(viewerId, room.id);

    if (!membership) {
      return null;
    }

    const dojo = await getSquadDojo(room.id);

    if (!dojo) {
      return null;
    }

    return { kind: "squad", dojo };
  }

  const state = await getRoomState(room.id);

  if (!state) {
    return null;
  }

  return { kind: "public", room: state };
}
