import { focusingUserIdsAmong } from "@/features/focus/repository";
import type { FriendshipStatus, PetSpecies } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export type FriendshipRow = {
  id: string;
  user1Id: string;
  user2Id: string;
  status: FriendshipStatus;
};

export function countFollowers(userId: string): Promise<number> {
  return prisma.follow.count({ where: { followingId: userId } });
}

export function countFollowing(userId: string): Promise<number> {
  return prisma.follow.count({ where: { followerId: userId } });
}

export function countFriends(userId: string): Promise<number> {
  return prisma.friendship.count({
    where: {
      status: "ACCEPTED",
      OR: [{ user1Id: userId }, { user2Id: userId }],
    },
  });
}

export function isFollowing(
  followerId: string,
  followingId: string,
): Promise<boolean> {
  return prisma.follow
    .findUnique({
      where: {
        followerId_followingId: { followerId, followingId },
      },
      select: { followerId: true },
    })
    .then((row) => row !== null);
}

/** Any friendship row between two users, either direction. */
export function findFriendshipBetween(
  userAId: string,
  userBId: string,
): Promise<FriendshipRow | null> {
  return prisma.friendship.findFirst({
    where: {
      OR: [
        { user1Id: userAId, user2Id: userBId },
        { user1Id: userBId, user2Id: userAId },
      ],
    },
    select: { id: true, user1Id: true, user2Id: true, status: true },
  });
}

export async function createFollow(
  followerId: string,
  followingId: string,
): Promise<void> {
  await prisma.follow.upsert({
    where: {
      followerId_followingId: { followerId, followingId },
    },
    create: { followerId, followingId },
    update: {},
  });
}

export async function deleteFollow(
  followerId: string,
  followingId: string,
): Promise<void> {
  await prisma.follow.deleteMany({
    where: { followerId, followingId },
  });
}

export async function createFriendshipRequest(
  initiatorId: string,
  recipientId: string,
): Promise<void> {
  await prisma.friendship.create({
    data: {
      user1Id: initiatorId,
      user2Id: recipientId,
      status: "PENDING",
    },
  });
}

export async function acceptFriendship(
  friendshipId: string,
  recipientId: string,
): Promise<boolean> {
  const result = await prisma.friendship.updateMany({
    where: {
      id: friendshipId,
      user2Id: recipientId,
      status: "PENDING",
    },
    data: { status: "ACCEPTED" },
  });

  return result.count > 0;
}

/** Reject = delete the pending row (recipient only). */
export async function rejectFriendship(
  friendshipId: string,
  recipientId: string,
): Promise<boolean> {
  const result = await prisma.friendship.deleteMany({
    where: {
      id: friendshipId,
      user2Id: recipientId,
      status: "PENDING",
    },
  });

  return result.count > 0;
}

export type SocialListPerson = {
  id: string;
  username: string;
  focusingNow: boolean;
  avatarUrl: string | null;
  pet: {
    name: string;
    species: PetSpecies;
  } | null;
};

const personSelect = {
  id: true,
  username: true,
  avatarUrl: true,
  pet: { select: { name: true, species: true } },
} as const;

type PersonRow = {
  id: string;
  username: string;
  avatarUrl: string | null;
  pet: { name: string; species: PetSpecies } | null;
};

async function withFocusingFlags(
  people: PersonRow[],
): Promise<SocialListPerson[]> {
  const focusing = await focusingUserIdsAmong(people.map((person) => person.id));

  return people.map((person) => ({
    ...person,
    focusingNow: focusing.has(person.id),
  }));
}

/** People who follow this user. */
export async function listFollowers(
  userId: string,
  take = 100,
): Promise<SocialListPerson[]> {
  const rows = await prisma.follow.findMany({
    where: { followingId: userId },
    orderBy: { createdAt: "desc" },
    take,
    select: { follower: { select: personSelect } },
  });

  return withFocusingFlags(rows.map((row) => row.follower));
}

/** People this user follows. */
export async function listFollowing(
  userId: string,
  take = 100,
): Promise<SocialListPerson[]> {
  const rows = await prisma.follow.findMany({
    where: { followerId: userId },
    orderBy: { createdAt: "desc" },
    take,
    select: { following: { select: personSelect } },
  });

  return withFocusingFlags(rows.map((row) => row.following));
}

/** Accepted friends of this user. */
export async function listFriends(
  userId: string,
  take = 100,
): Promise<SocialListPerson[]> {
  const rows = await prisma.friendship.findMany({
    where: {
      status: "ACCEPTED",
      OR: [{ user1Id: userId }, { user2Id: userId }],
    },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      user1Id: true,
      user1: { select: personSelect },
      user2: { select: personSelect },
    },
  });

  return withFocusingFlags(
    rows.map((row) => (row.user1Id === userId ? row.user2 : row.user1)),
  );
}
