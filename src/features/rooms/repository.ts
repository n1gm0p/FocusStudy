import { focusingUserIdsAmong } from "@/features/focus/repository";
import type { PetSpecies } from "@/generated/prisma/enums";
import { safeUserSelect } from "@/lib/db/safe-user";
import { prisma } from "@/lib/prisma";

export type RoomListItem = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  createdById: string | null;
  participantCount: number;
};

export type RoomParticipantState = {
  userId: string;
  username: string;
  avatarUrl: string | null;
  petSpecies: PetSpecies | null;
  status: "FOCUSING" | "IDLE";
};

export type RoomLeaderboardEntry = {
  userId: string;
  username: string;
  avatarUrl: string | null;
  petSpecies: PetSpecies | null;
  focusedSec: number;
};

export type RoomState = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  createdById: string | null;
  showLeaderboard: boolean;
  defaultFocusSec: number;
  participants: RoomParticipantState[];
  leaderboard: RoomLeaderboardEntry[];
};

export function findRoomBySlug(slug: string) {
  return prisma.room.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      createdById: true,
      isSquad: true,
      showLeaderboard: true,
      defaultFocusSec: true,
    },
  });
}

export function findRoomById(roomId: string) {
  return prisma.room.findUnique({
    where: { id: roomId },
    select: {
      id: true,
      slug: true,
      createdById: true,
      isSquad: true,
      showLeaderboard: true,
      defaultFocusSec: true,
      squadStatus: true,
    },
  });
}

export async function listRoomsWithPresence(): Promise<RoomListItem[]> {
  const rooms = await prisma.room.findMany({
    where: { isSquad: false },
    orderBy: { name: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      createdById: true,
      _count: {
        select: {
          participants: true,
        },
      },
    },
  });

  return rooms.map((room) => ({
    id: room.id,
    slug: room.slug,
    name: room.name,
    description: room.description,
    createdById: room.createdById,
    participantCount: room._count.participants,
  }));
}

/**
 * Place the user in `roomId`, leaving any other room first.
 * A user may have at most one RoomParticipant row.
 */
export async function upsertRoomParticipant(
  roomId: string,
  userId: string,
  now: Date = new Date(),
): Promise<string[]> {
  const leaving = await prisma.roomParticipant.findMany({
    where: { userId, roomId: { not: roomId } },
    select: { room: { select: { slug: true } } },
  });

  await prisma.$transaction([
    prisma.roomParticipant.deleteMany({
      where: { userId, roomId: { not: roomId } },
    }),
    prisma.roomParticipant.upsert({
      where: { roomId_userId: { roomId, userId } },
      create: { roomId, userId, joinedAt: now, lastSeen: now },
      update: { lastSeen: now },
    }),
  ]);

  return leaving.map((row) => row.room.slug);
}

export async function removeRoomParticipant(
  roomId: string,
  userId: string,
): Promise<void> {
  await prisma.roomParticipant.deleteMany({
    where: { roomId, userId },
  });
}

export type DashboardRoomPortal = {
  id: string;
  slug: string;
  name: string;
  participantCount: number;
};

/** Public (non-squad) room the user is currently in, if any. */
export async function findDashboardRoomMembership(
  userId: string,
): Promise<DashboardRoomPortal | null> {
  const row = await prisma.roomParticipant.findUnique({
    where: { userId },
    select: {
      room: {
        select: {
          id: true,
          slug: true,
          name: true,
          isSquad: true,
          _count: { select: { participants: true } },
        },
      },
    },
  });

  if (!row || row.room.isSquad) {
    return null;
  }

  return {
    id: row.room.id,
    slug: row.room.slug,
    name: row.room.name,
    participantCount: row.room._count.participants,
  };
}

async function loadRoomLeaderboard(
  roomId: string,
): Promise<RoomLeaderboardEntry[]> {
  const grouped = await prisma.focusSession.groupBy({
    by: ["userId"],
    where: {
      roomId,
      mode: "FOCUS",
      completedAt: { not: null },
      elapsedSec: { gte: 60 },
    },
    _sum: { elapsedSec: true },
    orderBy: { _sum: { elapsedSec: "desc" } },
    take: 10,
  });

  if (grouped.length === 0) {
    return [];
  }

  const users = await prisma.user.findMany({
    where: { id: { in: grouped.map((row) => row.userId) } },
    select: {
      ...safeUserSelect,
      pet: { select: { species: true } },
    },
  });

  const byId = new Map(users.map((user) => [user.id, user]));

  return grouped.flatMap((row) => {
    const user = byId.get(row.userId);

    if (!user) {
      return [];
    }

    return [
      {
        userId: user.id,
        username: user.username,
        avatarUrl: user.avatarUrl,
        petSpecies: user.pet?.species ?? null,
        focusedSec: row._sum.elapsedSec ?? 0,
      },
    ];
  });
}

export async function getRoomState(
  roomId: string,
  now: Date = new Date(),
): Promise<RoomState | null> {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      createdById: true,
      showLeaderboard: true,
      defaultFocusSec: true,
      participants: {
        orderBy: { joinedAt: "asc" },
        select: {
          userId: true,
          user: {
            select: {
              ...safeUserSelect,
              pet: { select: { species: true } },
            },
          },
        },
      },
    },
  });

  if (!room) {
    return null;
  }

  const focusingUserIds = await focusingUserIdsAmong(
    room.participants.map((participant) => participant.userId),
    now,
  );

  const leaderboard = room.showLeaderboard
    ? await loadRoomLeaderboard(room.id)
    : [];

  return {
    id: room.id,
    slug: room.slug,
    name: room.name,
    description: room.description,
    createdById: room.createdById,
    showLeaderboard: room.showLeaderboard,
    defaultFocusSec: room.defaultFocusSec,
    participants: room.participants.map((participant) => ({
      userId: participant.userId,
      username: participant.user.username,
      avatarUrl: participant.user.avatarUrl,
      petSpecies: participant.user.pet?.species ?? null,
      status: focusingUserIds.has(participant.userId) ? "FOCUSING" : "IDLE",
    })),
    leaderboard,
  };
}

export function createIncompleteRoomFocusSession(input: {
  userId: string;
  roomId: string;
  plannedSec: number;
  taskName: string | null;
}) {
  return prisma.focusSession.create({
    data: {
      userId: input.userId,
      roomId: input.roomId,
      mode: "FOCUS",
      plannedSec: input.plannedSec,
      elapsedSec: 0,
      taskName: input.taskName,
      completedAt: null,
    },
    select: { id: true },
  });
}

export async function closeOpenRoomFocusSessions(
  userId: string,
  roomId: string,
): Promise<void> {
  // Abandoned / superseded open rows must not count as completed FOCUS
  // (streak, analytics, trust gates).
  await prisma.focusSession.deleteMany({
    where: {
      userId,
      roomId,
      completedAt: null,
    },
  });
}

export function findOpenRoomFocusSession(userId: string, roomId: string) {
  return prisma.focusSession.findFirst({
    where: {
      userId,
      roomId,
      mode: "FOCUS",
      completedAt: null,
    },
    orderBy: { startedAt: "desc" },
    select: { id: true },
  });
}

export function completeFocusSessionById(
  id: string,
  data: {
    elapsedSec: number;
    plannedSec: number;
    taskName: string | null;
    clientId: string | null;
    completed: boolean;
    startedAtMs: number;
  },
) {
  const finishedAt = new Date();
  const elapsedSec = Math.max(data.elapsedSec, 1);

  return prisma.focusSession.update({
    where: { id },
    data: {
      elapsedSec,
      plannedSec: data.completed ? data.plannedSec : elapsedSec,
      taskName: data.taskName,
      clientId: data.clientId,
      startedAt: new Date(data.startedAtMs),
      completedAt: data.completed ? finishedAt : null,
    },
  });
}

export function createRoom(data: {
  slug: string;
  name: string;
  description: string | null;
  createdById: string;
  defaultFocusSec?: number;
  showLeaderboard?: boolean;
}) {
  return prisma.room.create({
    data: {
      slug: data.slug,
      name: data.name,
      description: data.description,
      createdById: data.createdById,
      defaultFocusSec: data.defaultFocusSec ?? 1500,
      showLeaderboard: data.showLeaderboard ?? true,
    },
    select: { id: true, slug: true, name: true },
  });
}

export async function isRoomSlugTaken(slug: string): Promise<boolean> {
  const existing = await prisma.room.findUnique({
    where: { slug },
    select: { id: true },
  });

  return existing !== null;
}

export async function updateRoomSettings(
  roomId: string,
  data: {
    showLeaderboard?: boolean;
    defaultFocusSec?: number;
  },
) {
  return prisma.room.update({
    where: { id: roomId },
    data,
    select: {
      id: true,
      slug: true,
      showLeaderboard: true,
      defaultFocusSec: true,
    },
  });
}

export function deleteRoomById(roomId: string) {
  return prisma.room.delete({ where: { id: roomId } });
}
