import { SQUAD_STATUS_ACTIVE } from "@/features/squads/schema";
import type { PetSpecies } from "@/generated/prisma/enums";
import { safeUserSelect } from "@/lib/db/safe-user";
import { prisma } from "@/lib/prisma";

export type SquadLeaderboardMemberRow = {
  userId: string;
  username: string;
  avatarUrl: string | null;
  petSpecies: PetSpecies | null;
};

export type ActiveSquadRow = {
  id: string;
  name: string;
  slug: string;
  members: SquadLeaderboardMemberRow[];
};

export type PublicRoomRow = {
  id: string;
  name: string;
  slug: string;
  participantCount: number;
  creator: {
    id: string;
    username: string;
    avatarUrl: string | null;
  } | null;
};

export async function listActiveSquads(): Promise<ActiveSquadRow[]> {
  const rooms = await prisma.room.findMany({
    where: { isSquad: true, squadStatus: SQUAD_STATUS_ACTIVE },
    select: {
      id: true,
      name: true,
      slug: true,
      memberships: {
        orderBy: { joinedAt: "asc" },
        select: {
          userId: true,
          user: {
            select: {
              username: true,
              avatarUrl: true,
              pet: { select: { species: true } },
            },
          },
        },
      },
    },
  });

  return rooms.flatMap((room) => {
    if (room.memberships.length === 0) {
      return [];
    }

    return [
      {
        id: room.id,
        name: room.name,
        slug: room.slug,
        members: room.memberships.map((membership) => ({
          userId: membership.userId,
          username: membership.user.username,
          avatarUrl: membership.user.avatarUrl,
          petSpecies: membership.user.pet?.species ?? null,
        })),
      },
    ];
  });
}

export async function listPublicRooms(): Promise<PublicRoomRow[]> {
  const rooms = await prisma.room.findMany({
    where: { isSquad: false },
    select: {
      id: true,
      name: true,
      slug: true,
      createdBy: {
        select: safeUserSelect,
      },
      _count: {
        select: {
          participants: true,
        },
      },
    },
    orderBy: { name: "asc" },
    take: 20,
  });

  return rooms.map((room) => ({
    id: room.id,
    name: room.name,
    slug: room.slug,
    participantCount: room._count.participants,
    creator: room.createdBy,
  }));
}

export type SoloLeaderboardUserRow = {
  userId: string;
  username: string;
  avatarUrl: string | null;
  petSpecies: PetSpecies | null;
};

/** Users with no squad membership and no room participation. */
export async function listSoloUsers(): Promise<SoloLeaderboardUserRow[]> {
  const users = await prisma.user.findMany({
    where: {
      memberships: { none: {} },
      roomParticipations: { none: {} },
    },
    select: {
      ...safeUserSelect,
      pet: { select: { species: true } },
    },
  });

  return users.map((user) => ({
    userId: user.id,
    username: user.username,
    avatarUrl: user.avatarUrl,
    petSpecies: user.pet?.species ?? null,
  }));
}

export async function sumCompletedFocusSince(
  userIds: string[],
  since: Date,
): Promise<Map<string, number>> {
  if (userIds.length === 0) {
    return new Map();
  }

  const grouped = await prisma.focusSession.groupBy({
    by: ["userId"],
    where: {
      userId: { in: userIds },
      mode: "FOCUS",
      completedAt: { gte: since },
      elapsedSec: { gte: 60 },
    },
    _sum: { elapsedSec: true },
  });

  return new Map(
    grouped.map((row) => [row.userId, row._sum.elapsedSec ?? 0]),
  );
}
