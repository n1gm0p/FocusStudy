import type { NotificationType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export type NotificationListItem = {
  id: string;
  type: NotificationType;
  readAt: Date | null;
  createdAt: Date;
  actor: {
    username: string;
  };
  /** True when this FRIEND_REQUEST still has a pending friendship. */
  canRespond: boolean;
};

/** Idempotent create — unique (recipient, actor, type) prevents duplicates. */
export async function createNotification(input: {
  recipientId: string;
  actorId: string;
  type: NotificationType;
}): Promise<void> {
  if (input.recipientId === input.actorId) {
    return;
  }

  await prisma.notification.upsert({
    where: {
      recipientId_actorId_type: {
        recipientId: input.recipientId,
        actorId: input.actorId,
        type: input.type,
      },
    },
    create: {
      recipientId: input.recipientId,
      actorId: input.actorId,
      type: input.type,
    },
    update: {},
  });
}

export async function deleteNotifications(input: {
  recipientId: string;
  actorId: string;
  type: NotificationType;
}): Promise<void> {
  await prisma.notification.deleteMany({
    where: {
      recipientId: input.recipientId,
      actorId: input.actorId,
      type: input.type,
    },
  });
}

export function countUnreadNotifications(recipientId: string): Promise<number> {
  return prisma.notification.count({
    where: {
      recipientId,
      readAt: null,
      // Follower spam is not actionable — keep the badge honest.
      type: { not: "NEW_FOLLOWER" },
    },
  });
}

export async function listNotificationsForUser(
  recipientId: string,
  take = 50,
): Promise<NotificationListItem[]> {
  const rows = await prisma.notification.findMany({
    where: {
      recipientId,
      type: { not: "NEW_FOLLOWER" },
    },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      type: true,
      readAt: true,
      createdAt: true,
      actorId: true,
      actor: { select: { username: true } },
    },
  });

  const requestActorIds = rows
    .filter((row) => row.type === "FRIEND_REQUEST")
    .map((row) => row.actorId);

  const pendingByActor = new Set<string>();

  if (requestActorIds.length > 0) {
    const pending = await prisma.friendship.findMany({
      where: {
        user2Id: recipientId,
        user1Id: { in: requestActorIds },
        status: "PENDING",
      },
      select: { user1Id: true },
    });

    for (const row of pending) {
      pendingByActor.add(row.user1Id);
    }
  }

  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    readAt: row.readAt,
    createdAt: row.createdAt,
    actor: row.actor,
    canRespond:
      row.type === "FRIEND_REQUEST" && pendingByActor.has(row.actorId),
  }));
}

/** Marks one notification read — only if it belongs to recipientId. */
export async function markNotificationRead(
  notificationId: string,
  recipientId: string,
): Promise<boolean> {
  const result = await prisma.notification.updateMany({
    where: {
      id: notificationId,
      recipientId,
      readAt: null,
    },
    data: { readAt: new Date() },
  });

  return result.count > 0;
}

/** Mark a typed notification from a specific actor as read for this recipient. */
export async function markNotificationReadByActor(input: {
  recipientId: string;
  actorId: string;
  type: NotificationType;
}): Promise<void> {
  await prisma.notification.updateMany({
    where: {
      recipientId: input.recipientId,
      actorId: input.actorId,
      type: input.type,
      readAt: null,
    },
    data: { readAt: new Date() },
  });
}

export async function markAllNotificationsRead(
  recipientId: string,
): Promise<number> {
  const result = await prisma.notification.updateMany({
    where: { recipientId, readAt: null },
    data: { readAt: new Date() },
  });

  return result.count;
}

/**
 * Squad oath alerts may target the same user as actor (the slacker)
 * and must re-light the bell if the oath breaks again.
 */
export async function upsertOathNotification(input: {
  recipientId: string;
  actorId: string;
  type: NotificationType;
}): Promise<void> {
  await prisma.notification.upsert({
    where: {
      recipientId_actorId_type: {
        recipientId: input.recipientId,
        actorId: input.actorId,
        type: input.type,
      },
    },
    create: {
      recipientId: input.recipientId,
      actorId: input.actorId,
      type: input.type,
    },
    update: {
      readAt: null,
      createdAt: new Date(),
    },
  });
}
