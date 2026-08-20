import {
  startOfWeekIso,
  startOfZonedDay,
} from "@/features/focus/timezone";
import { MATCHED_SQUAD_NAME } from "@/features/matchmaking/schema";
import type { PetSpecies } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

import {
  listActiveSquads,
  listPublicRooms,
  listSoloUsers,
  sumCompletedFocusSince,
} from "./repository";
import { LEADERBOARD_SIZE } from "./schema";

export type SquadLeaderboardMember = {
  userId: string;
  username: string;
  avatarUrl: string | null;
  petSpecies: PetSpecies | null;
};

export type SquadLeaderboardEntry = {
  rank: number;
  roomId: string;
  slug: string;
  name: string;
  focusedSec: number;
  isCurrentUserSquad: boolean;
  members: SquadLeaderboardMember[];
};

export type RoomLeaderboardEntry = {
  rank: number;
  roomId: string;
  slug: string;
  name: string;
  focusedSec: number;
  participantCount: number;
  creator: {
    id: string;
    username: string;
    avatarUrl: string | null;
  } | null;
};

export type SoloLeaderboardEntry = {
  rank: number;
  userId: string;
  username: string;
  avatarUrl: string | null;
  petSpecies: PetSpecies | null;
  focusedSec: number;
};

export function squadDisplayName(
  roomName: string,
  usernames: string[],
): string {
  const trimmed = roomName.trim();
  const generic = trimmed.length === 0 || trimmed === MATCHED_SQUAD_NAME;

  if (!generic) {
    return trimmed;
  }

  if (usernames.length >= 2) {
    const first = usernames[0];
    const second = usernames[1];

    if (first && second) {
      return `${first} & ${second}`;
    }
  }

  const only = usernames[0];

  if (only) {
    return only;
  }

  return "Squad";
}

function startOfUtcWeek(now: Date): Date {
  const monday = startOfWeekIso(now, "UTC");
  return startOfZonedDay(monday, "UTC");
}

/** Weekly FOCUS totals for active squads, ranked high to low. UTC Monday cycle. */
export async function getWeeklySquadLeaderboard(
  viewerId: string,
  now: Date = new Date(),
): Promise<SquadLeaderboardEntry[]> {
  const squads = await listActiveSquads();
  const userIds = [
    ...new Set(
      squads.flatMap((squad) => squad.members.map((member) => member.userId)),
    ),
  ];
  const totals = await sumCompletedFocusSince(userIds, startOfUtcWeek(now));

  const ranked = squads
    .map((squad) => {
      const focusedSec = squad.members.reduce(
        (sum, member) => sum + (totals.get(member.userId) ?? 0),
        0,
      );

      return {
        roomId: squad.id,
        slug: squad.slug,
        name: squadDisplayName(
          squad.name,
          squad.members.map((member) => member.username),
        ),
        focusedSec,
        isCurrentUserSquad: squad.members.some(
          (member) => member.userId === viewerId,
        ),
        members: squad.members,
      };
    })
    .sort((a, b) => {
      if (b.focusedSec !== a.focusedSec) {
        return b.focusedSec - a.focusedSec;
      }

      return a.name.localeCompare(b.name) || a.roomId.localeCompare(b.roomId);
    })
    .map((squad, index) => ({ ...squad, rank: index + 1 }));

  const top = ranked.slice(0, LEADERBOARD_SIZE);
  const own = ranked.find((squad) => squad.isCurrentUserSquad);

  if (own && !top.some((squad) => squad.roomId === own.roomId)) {
    top.push(own);
  }

  return top;
}

/** Weekly FOCUS totals for public rooms, ranked high to low. */
export async function getWeeklyRoomLeaderboard(
  now: Date = new Date(),
): Promise<RoomLeaderboardEntry[]> {
  const rooms = await listPublicRooms();

  if (rooms.length === 0) {
    return [];
  }

  const roomIds = rooms.map((room) => room.id);
  const grouped = await sumCompletedFocusByRoomSince(roomIds, startOfUtcWeek(now));

  return rooms
    .map((room) => ({
      roomId: room.id,
      slug: room.slug,
      name: room.name,
      focusedSec: grouped.get(room.id) ?? 0,
      participantCount: room.participantCount,
      creator: room.creator,
    }))
    .sort((a, b) => {
      if (b.focusedSec !== a.focusedSec) {
        return b.focusedSec - a.focusedSec;
      }
      if (b.participantCount !== a.participantCount) {
        return b.participantCount - a.participantCount;
      }
      return a.name.localeCompare(b.name) || a.roomId.localeCompare(b.roomId);
    })
    .slice(0, LEADERBOARD_SIZE)
    .map((room, index) => ({ ...room, rank: index + 1 }));
}

/** Weekly FOCUS totals for users in neither a squad nor a public room. */
export async function getTopSoloUsers(
  now: Date = new Date(),
): Promise<SoloLeaderboardEntry[]> {
  const solos = await listSoloUsers();

  if (solos.length === 0) {
    return [];
  }

  const totals = await sumCompletedFocusSince(
    solos.map((user) => user.userId),
    startOfUtcWeek(now),
  );

  return solos
    .map((user) => ({
      userId: user.userId,
      username: user.username,
      avatarUrl: user.avatarUrl,
      petSpecies: user.petSpecies,
      focusedSec: totals.get(user.userId) ?? 0,
    }))
    .filter((user) => user.focusedSec > 0)
    .sort((a, b) => {
      if (b.focusedSec !== a.focusedSec) {
        return b.focusedSec - a.focusedSec;
      }

      return a.username.localeCompare(b.username);
    })
    .slice(0, LEADERBOARD_SIZE)
    .map((user, index) => ({ ...user, rank: index + 1 }));
}

async function sumCompletedFocusByRoomSince(
  roomIds: string[],
  since: Date,
): Promise<Map<string, number>> {
  const grouped = await prisma.focusSession.groupBy({
    by: ["roomId"],
    where: {
      roomId: { in: roomIds },
      mode: "FOCUS",
      completedAt: { gte: since },
      elapsedSec: { gte: 60 },
    },
    _sum: { elapsedSec: true },
  });

  return new Map(
    grouped.flatMap((row) =>
      row.roomId ? [[row.roomId, row._sum.elapsedSec ?? 0] as const] : [],
    ),
  );
}
