import { getFocusOverview } from "@/features/focus/overview";
import { focusingUserIdsAmong } from "@/features/focus/repository";
import { readClientTimeZone } from "@/features/focus/read-timezone";
import type { PetSpecies } from "@/generated/prisma/enums";

import {
  findDashboardSquadMembership,
  removeMembershipForUserInRoom,
  findSquadRoomById,
  listSquadMemberships,
  listSquadMessages,
} from "./repository";
import { type SquadStatus, SQUAD_CHAT_HISTORY } from "./schema";

export type SquadMemberView = {
  userId: string;
  username: string;
  avatarUrl: string | null;
  petName: string | null;
  petSpecies: PetSpecies | null;
  streakDays: number;
  status: "FOCUSING" | "IDLE";
};

export type SquadQuotedMessage = {
  id: string;
  content: string;
  senderId: string;
  senderUsername: string;
  senderAvatarUrl: string | null;
};

export type SquadMessageView = {
  id: string;
  content: string;
  createdAt: string;
  roomId: string;
  senderId: string;
  senderUsername: string;
  senderAvatarUrl: string | null;
  author: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
  replyTo: SquadQuotedMessage | null;
};

export type SquadHomeRoom = {
  id: string;
  name: string;
  slug: string;
  squadStatus: SquadStatus;
  partner: {
    userId: string;
    username: string;
    avatarUrl: string | null;
  } | null;
};

export async function getUserSquadRoom(
  userId: string,
): Promise<SquadHomeRoom | null> {
  const membership = await findDashboardSquadMembership(userId);

  if (!membership) {
    return null;
  }

  if (!membership.room?.isSquad) {
    await removeMembershipForUserInRoom(userId, membership.roomId);
    return null;
  }
  const room = membership.room;
  const partner = room.memberships[0] ?? null;

  return {
    id: room.id,
    name: room.name,
    slug: room.slug,
    squadStatus: room.squadStatus as SquadStatus,
    partner: partner
      ? {
          userId: partner.userId,
          username: partner.user.username,
          avatarUrl: partner.user.avatarUrl,
        }
      : null,
  };
}

export type SquadRoomViewData = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  createdById: string | null;
  defaultFocusSec: number;
};

export type SquadDojo = {
  room: SquadRoomViewData;
  memberships: SquadMemberView[];
  messages: SquadMessageView[];
};

export function toSquadMessageView(message: {
  id: string;
  roomId: string;
  content: string;
  createdAt: Date;
  senderId: string;
  sender: { id: string; username: string; avatarUrl: string | null };
  replyTo: {
    id: string;
    content: string;
    senderId: string;
    sender: { id: string; username: string; avatarUrl: string | null };
  } | null;
}): SquadMessageView {
  return {
    id: message.id,
    content: message.content,
    createdAt: message.createdAt.toISOString(),
    roomId: message.roomId,
    senderId: message.senderId,
    senderUsername: message.sender.username,
    senderAvatarUrl: message.sender.avatarUrl,
    author: {
      id: message.sender.id,
      username: message.sender.username,
      avatarUrl: message.sender.avatarUrl,
    },
    replyTo: message.replyTo
      ? {
          id: message.replyTo.id,
          content: message.replyTo.content,
          senderId: message.replyTo.senderId,
          senderUsername: message.replyTo.sender.username,
          senderAvatarUrl: message.replyTo.sender.avatarUrl,
        }
      : null,
  };
}

export async function loadSquadMessages(
  roomId: string,
): Promise<SquadMessageView[]> {
  const messages = await listSquadMessages(roomId, SQUAD_CHAT_HISTORY);

  return messages.map(toSquadMessageView);
}

export async function getSquadDojo(roomId: string): Promise<SquadDojo | null> {
  const room = await findSquadRoomById(roomId);

  if (!room?.isSquad) {
    return null;
  }

  const [memberships, messages, timeZone] = await Promise.all([
    listSquadMemberships(roomId),
    loadSquadMessages(roomId),
    readClientTimeZone(),
  ]);

  const now = new Date();
  const focusingIds = await focusingUserIdsAmong(
    memberships.map((row) => row.userId),
    now,
  );

  const members: SquadMemberView[] = await Promise.all(
    memberships.map(async (row) => {
      const overview = await getFocusOverview(row.userId, now, timeZone);

      return {
        userId: row.userId,
        username: row.user.username,
        avatarUrl: row.user.avatarUrl,
        petName: row.user.pet?.name ?? null,
        petSpecies: row.user.pet?.species ?? null,
        streakDays: overview.streakDays,
        status: focusingIds.has(row.userId) ? "FOCUSING" : "IDLE",
      };
    }),
  );

  return {
    room: {
      id: room.id,
      slug: room.slug,
      name: room.name,
      description: room.description,
      createdById: room.createdById,
      defaultFocusSec: room.defaultFocusSec,
    },
    memberships: members,
    messages,
  };
}
