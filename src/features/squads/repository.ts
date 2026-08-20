import { slugifyRoomName } from "@/features/rooms/trust";
import { safeUserSelect, safeUserWithPetSelect } from "@/lib/db/safe-user";
import { prisma } from "@/lib/prisma";

import { SQUAD_STATUS_ACTIVE, SQUAD_STATUS_FROZEN } from "./schema";

export function findSquadRoom(roomId: string) {
  return prisma.room.findUnique({
    where: { id: roomId },
    select: {
      id: true,
      slug: true,
      isSquad: true,
      squadCapacity: true,
      squadStatus: true,
    },
  });
}

export function findMembership(userId: string, roomId: string) {
  return prisma.squadMembership.findFirst({
    where: { userId, roomId },
    select: { id: true },
  });
}

export function findMembershipForUser(userId: string) {
  return prisma.squadMembership.findUnique({
    where: { userId },
    select: {
      id: true,
      roomId: true,
      room: {
        select: {
          slug: true,
          name: true,
          isSquad: true,
          squadStatus: true,
        },
      },
    },
  });
}

export function findDashboardSquadMembership(userId: string) {
  return prisma.squadMembership.findUnique({
    where: { userId },
    select: {
      roomId: true,
      room: {
        select: {
          id: true,
          slug: true,
          name: true,
          isSquad: true,
          squadStatus: true,
          memberships: {
            where: { userId: { not: userId } },
            select: { userId: true, user: { select: safeUserSelect } },
          },
        },
      },
    },
  });
}

export async function removeMembershipForUserInRoom(
  userId: string,
  roomId: string,
): Promise<void> {
  await prisma.squadMembership.deleteMany({
    where: { userId, roomId },
  });
}

/** Other members in the caller's active squad, if they have one. */
export async function listSquadPartnerUserIds(
  userId: string,
): Promise<string[]> {
  const membership = await prisma.squadMembership.findUnique({
    where: { userId },
    select: {
      room: {
        select: {
          memberships: {
            where: { userId: { not: userId } },
            select: { userId: true },
          },
        },
      },
    },
  });

  return membership?.room.memberships.map((row) => row.userId) ?? [];
}

export async function isRoomSlugTaken(slug: string): Promise<boolean> {
  const existing = await prisma.room.findUnique({
    where: { slug },
    select: { id: true },
  });

  return existing !== null;
}

export async function allocateSquadSlug(name: string): Promise<string> {
  const base = slugifyRoomName(name);

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const suffix = Math.floor(100 + Math.random() * 900).toString();
    const slug = `${base}-${suffix}`.slice(0, 48);

    if (!(await isRoomSlugTaken(slug))) {
      return slug;
    }
  }

  const fallback = `${base}-${Date.now().toString(36)}`.slice(0, 48);

  if (await isRoomSlugTaken(fallback)) {
    throw new Error("Could not allocate a unique room slug");
  }

  return fallback;
}

export async function createSquadWithOwner(data: {
  slug: string;
  name: string;
  capacity: number;
  createdById: string;
}) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.squadMembership.findUnique({
      where: { userId: data.createdById },
      select: { id: true },
    });

    if (existing) {
      return { ok: false as const, error: "already-member" };
    }

    const room = await tx.room.create({
      data: {
        slug: data.slug,
        name: data.name,
        createdById: data.createdById,
        isSquad: true,
        squadCapacity: data.capacity,
      },
      select: { id: true, slug: true },
    });

    await tx.squadMembership.create({
      data: {
        userId: data.createdById,
        roomId: room.id,
      },
    });

    return { ok: true as const, room };
  });
}

/** Auto-create a 2-person squad after a mutual like. */
export async function createMatchedDuo(data: {
  name: string;
  createdById: string;
  partnerId: string;
}) {
  const slug = await allocateSquadSlug(data.name);

  return prisma.$transaction(async (tx) => {
    const occupied = await tx.squadMembership.findMany({
      where: { userId: { in: [data.createdById, data.partnerId] } },
      select: { userId: true },
    });

    if (occupied.length > 0) {
      return { ok: false as const, error: "already-member" as const };
    }

    const room = await tx.room.create({
      data: {
        slug,
        name: data.name,
        createdById: data.createdById,
        isSquad: true,
        squadCapacity: 2,
      },
      select: { id: true, slug: true },
    });

    await tx.squadMembership.createMany({
      data: [
        { userId: data.createdById, roomId: room.id },
        { userId: data.partnerId, roomId: room.id },
      ],
    });

    await tx.matchProfile.updateMany({
      where: { userId: { in: [data.createdById, data.partnerId] } },
      data: { isActive: false },
    });

    return { ok: true as const, room };
  });
}

export async function joinSquadIfOpen(data: {
  roomId: string;
  userId: string;
}) {
  return prisma.$transaction(async (tx) => {
    const room = await tx.room.findUnique({
      where: { id: data.roomId },
      select: {
        id: true,
        slug: true,
        isSquad: true,
        squadCapacity: true,
      },
    });

    if (!room || !room.isSquad || room.squadCapacity == null) {
      return { ok: false as const, error: "not-found" };
    }

    const alreadyHere = await tx.squadMembership.findUnique({
      where: { userId_roomId: { userId: data.userId, roomId: room.id } },
      select: { id: true },
    });

    if (alreadyHere) {
      return { ok: true as const, room, alreadyMember: true };
    }

    const otherSquad = await tx.squadMembership.findUnique({
      where: { userId: data.userId },
      select: { id: true },
    });

    if (otherSquad) {
      return { ok: false as const, error: "already-member" };
    }

    const memberCount = await tx.squadMembership.count({
      where: { roomId: room.id },
    });

    if (memberCount >= room.squadCapacity) {
      return { ok: false as const, error: "full" };
    }

    await tx.squadMembership.create({
      data: {
        userId: data.userId,
        roomId: room.id,
      },
    });

    return { ok: true as const, room, alreadyMember: false };
  });
}

export async function leaveSquadMembership(userId: string, roomId: string) {
  return prisma.$transaction(async (tx) => {
    const room = await tx.room.findUnique({
      where: { id: roomId },
      select: { id: true, slug: true, isSquad: true },
    });

    if (!room?.isSquad) {
      return { ok: false as const, error: "not-found" as const };
    }

    const membership = await tx.squadMembership.findUnique({
      where: { userId_roomId: { userId, roomId: room.id } },
      select: { id: true },
    });

    if (!membership) {
      return { ok: false as const, error: "not-member" as const };
    }

    const members = await tx.squadMembership.findMany({
      where: { roomId: room.id },
      select: { userId: true },
    });
    const memberIds = members.map((member) => member.userId);
    const partnerIds = memberIds.filter((id) => id !== userId);

    if (memberIds.length > 1) {
      await tx.swipe.deleteMany({
        where: {
          swiperId: { in: memberIds },
          targetId: { in: memberIds },
        },
      });
    }

    if (memberIds.length > 0) {
      await tx.matchProfile.updateMany({
        where: { userId: { in: memberIds } },
        data: { isActive: true },
      });
    }

    // Cascade removes memberships, participants, and messages.
    await tx.room.delete({ where: { id: room.id } });

    return {
      ok: true as const,
      slug: room.slug,
      partnerIds,
      emptied: true as const,
    };
  });
}

const squadMessageSelect = {
  id: true,
  roomId: true,
  content: true,
  createdAt: true,
  senderId: true,
  sender: { select: safeUserSelect },
  replyTo: {
    select: {
      id: true,
      content: true,
      senderId: true,
      sender: { select: safeUserSelect },
    },
  },
} as const;

export function findSquadMessageInRoom(messageId: string, roomId: string) {
  return prisma.roomMessage.findFirst({
    where: { id: messageId, roomId },
    select: { id: true },
  });
}

export function createSquadMessage(data: {
  roomId: string;
  senderId: string;
  content: string;
  replyToId?: string;
}) {
  return prisma.roomMessage.create({
    data: {
      roomId: data.roomId,
      senderId: data.senderId,
      content: data.content,
      ...(data.replyToId ? { replyToId: data.replyToId } : {}),
    },
    select: squadMessageSelect,
  });
}

export function findSquadRoomById(roomId: string) {
  return prisma.room.findUnique({
    where: { id: roomId },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      createdById: true,
      isSquad: true,
      defaultFocusSec: true,
      squadStatus: true,
      slackerId: true,
    },
  });
}

export function listSquadMemberships(roomId: string) {
  return prisma.squadMembership.findMany({
    where: { roomId },
    orderBy: { joinedAt: "asc" },
    select: {
      userId: true,
      user: {
        select: {
          ...safeUserWithPetSelect,
        },
      },
    },
  });
}

export async function listSquadMessages(roomId: string, take: number) {
  const rows = await prisma.roomMessage.findMany({
    where: { roomId },
    orderBy: { createdAt: "desc" },
    take,
    select: squadMessageSelect,
  });

  return rows.reverse();
}

export function findSquadOathSnapshot(roomId: string) {
  return prisma.room.findUnique({
    where: { id: roomId },
    select: {
      id: true,
      slug: true,
      isSquad: true,
      squadStatus: true,
      slackerId: true,
      lastGraceDate: true,
      memberships: {
        orderBy: { joinedAt: "asc" },
        select: { userId: true },
      },
    },
  });
}

export function freezeSquadRoom(roomId: string, slackerId: string) {
  return prisma.room.update({
    where: { id: roomId },
    data: {
      squadStatus: SQUAD_STATUS_FROZEN,
      slackerId,
    },
    select: { id: true },
  });
}

export function forgiveSquadRoom(roomId: string, lastGraceDate: string) {
  return prisma.room.update({
    where: { id: roomId },
    data: {
      squadStatus: SQUAD_STATUS_ACTIVE,
      slackerId: null,
      lastGraceDate,
    },
    select: { id: true, slug: true },
  });
}

export async function dissolveSquadRoom(roomId: string) {
  return prisma.$transaction(async (tx) => {
    const room = await tx.room.findUnique({
      where: { id: roomId },
      select: { id: true, slug: true, isSquad: true },
    });

    if (!room?.isSquad) {
      return { ok: false as const, error: "not-found" as const };
    }

    const members = await tx.squadMembership.findMany({
      where: { roomId: room.id },
      select: { userId: true },
    });
    const userIds = members.map((member) => member.userId);

    if (userIds.length > 0) {
      await tx.swipe.deleteMany({
        where: {
          swiperId: { in: userIds },
          targetId: { in: userIds },
        },
      });

      await tx.matchProfile.updateMany({
        where: { userId: { in: userIds } },
        data: { isActive: true },
      });
    }

    await tx.room.delete({ where: { id: room.id } });

    return { ok: true as const, slug: room.slug, userIds };
  });
}

/** Closed squad the user belongs to, plus everyone else in it. */
export async function findSquadDeparture(userId: string): Promise<{
  roomId: string;
  partnerIds: string[];
} | null> {
  const membership = await findMembershipForUser(userId);

  if (!membership?.room.isSquad) {
    return null;
  }

  const members = await prisma.squadMembership.findMany({
    where: { roomId: membership.roomId },
    select: { userId: true },
  });

  return {
    roomId: membership.roomId,
    partnerIds: members
      .map((member) => member.userId)
      .filter((id) => id !== userId),
  };
}
