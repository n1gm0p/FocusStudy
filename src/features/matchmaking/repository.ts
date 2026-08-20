import type { PetSpecies } from "@/generated/prisma/enums";
import { safeUserWithPetSelect } from "@/lib/db/safe-user";
import { prisma } from "@/lib/prisma";

import { MATCH_CANDIDATE_POOL, type UpdateMatchProfileInput } from "./schema";

export function findSwipe(swiperId: string, targetId: string) {
  return prisma.swipe.findUnique({
    where: { swiperId_targetId: { swiperId, targetId } },
    select: { id: true, isLike: true },
  });
}

export function createSwipe(data: {
  swiperId: string;
  targetId: string;
  isLike: boolean;
}) {
  return prisma.swipe.create({
    data,
    select: { id: true, isLike: true },
  });
}

export function findMatchProfile(userId: string) {
  return prisma.matchProfile.findUnique({
    where: { userId },
    select: {
      isSetupComplete: true,
      age: true,
      studyLevel: true,
      dailyGoalHours: true,
      bio: true,
      tags: true,
      timezone: true,
    },
  });
}

export function findUserTagSources(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { goal: true, interest: true },
  });
}

export function upsertMatchProfile(
  userId: string,
  data: UpdateMatchProfileInput,
  timezone: string,
) {
  const zone = timezone.trim() || "UTC";

  return prisma.matchProfile.upsert({
    where: { userId },
    create: {
      userId,
      tags: data.tags,
      lookingForSize: 2,
      age: data.age,
      studyLevel: data.studyLevel,
      dailyGoalHours: data.dailyGoalHours,
      bio: data.bio,
      timezone: zone,
      isSetupComplete: true,
      isActive: true,
    },
    update: {
      tags: data.tags,
      age: data.age,
      studyLevel: data.studyLevel,
      dailyGoalHours: data.dailyGoalHours,
      bio: data.bio,
      timezone: zone,
      isSetupComplete: true,
      isActive: true,
    },
    select: { userId: true },
  });
}

export type MatchCandidateRow = {
  userId: string;
  username: string;
  avatarUrl: string | null;
  tags: string[];
  age: number | null;
  studyLevel: string | null;
  dailyGoalHours: number | null;
  bio: string | null;
  timezone: string | null;
  hasLikedYou: boolean;
  petName: string | null;
  petSpecies: PetSpecies | null;
  experience: number;
};

function matchCandidateSelect(viewerId: string) {
  return {
    userId: true,
    tags: true,
    age: true,
    studyLevel: true,
    dailyGoalHours: true,
    bio: true,
    timezone: true,
    user: {
      select: {
        ...safeUserWithPetSelect,
        swipesMade: {
          where: { targetId: viewerId, isLike: true },
          select: { id: true },
          take: 1,
        },
      },
    },
  } as const;
}

function toCandidateRow(
  profile: {
    userId: string;
    tags: string[];
    age: number | null;
    studyLevel: string | null;
    dailyGoalHours: number | null;
    bio: string | null;
    timezone: string | null;
    user: {
      username: string;
      avatarUrl: string | null;
      pet: {
        name: string;
        species: PetSpecies;
        experience: number;
      } | null;
      swipesMade: { id: string }[];
    };
  },
): MatchCandidateRow {
  return {
    userId: profile.userId,
    username: profile.user.username,
    avatarUrl: profile.user.avatarUrl,
    tags: profile.tags,
    age: profile.age,
    studyLevel: profile.studyLevel,
    dailyGoalHours: profile.dailyGoalHours,
    bio: profile.bio,
    timezone: profile.timezone,
    hasLikedYou: profile.user.swipesMade.length > 0,
    petName: profile.user.pet?.name ?? null,
    petSpecies: profile.user.pet?.species ?? null,
    experience: profile.user.pet?.experience ?? 0,
  };
}

export async function listUnswipedProfiles(
  viewerId: string,
  take: number = MATCH_CANDIDATE_POOL,
): Promise<MatchCandidateRow[]> {
  const mySwipes = await prisma.swipe.findMany({
    where: { swiperId: viewerId },
    select: { targetId: true },
  });
  const swipedUserIds = mySwipes.map((row) => row.targetId);
  const excludedUserIds = [viewerId, ...swipedUserIds];
  const available = {
    memberships: { none: { room: { isSquad: true } } },
  } as const;

  const incoming = await prisma.matchProfile.findMany({
    where: {
      userId: { notIn: excludedUserIds },
      isSetupComplete: true,
      isActive: true,
      user: {
        ...available,
        swipesMade: { some: { targetId: viewerId, isLike: true } },
      },
    },
    take,
    orderBy: { userId: "asc" },
    select: matchCandidateSelect(viewerId),
  });

  const remaining = take - incoming.length;
  const rest =
    remaining > 0
      ? await prisma.matchProfile.findMany({
          where: {
            userId: {
              notIn: [
                ...excludedUserIds,
                ...incoming.map((profile) => profile.userId),
              ],
            },
            isSetupComplete: true,
            isActive: true,
            user: {
              ...available,
              swipesMade: { none: { targetId: viewerId, isLike: true } },
            },
          },
          take: remaining,
          orderBy: { userId: "asc" },
          select: matchCandidateSelect(viewerId),
        })
      : [];

  return [...incoming, ...rest].map(toCandidateRow);
}

export function userExists(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
}
