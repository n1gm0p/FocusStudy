import type { FocusGoal } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

import { DEFAULT_PET_NAME, type OnboardingInput } from "./schema";

export type OnboardingState = {
  isComplete: boolean;
  /** Rules were accepted but companion/goal is still missing. */
  skipInitiation: boolean;
  goal: FocusGoal | null;
};

export async function getOnboardingState(
  userId: string,
): Promise<OnboardingState> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      isOnboarded: true,
      goal: true,
      pet: { select: { id: true } },
    },
  });

  const hasGoal = Boolean(user?.goal);
  const hasPet = Boolean(user?.pet);
  const isOnboarded = Boolean(user?.isOnboarded);

  return {
    isComplete: isOnboarded && hasGoal && hasPet,
    skipInitiation: isOnboarded,
    goal: user?.goal ?? null,
  };
}

export async function isOnboardingComplete(userId: string): Promise<boolean> {
  return (await getOnboardingState(userId)).isComplete;
}

export async function completeOnboardingRecord(
  userId: string,
  input: OnboardingInput,
): Promise<void> {
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: {
        goal: input.goal,
        isOnboarded: true,
      },
    }),
    prisma.pet.upsert({
      where: { userId },
      update: {},
      create: {
        userId,
        species: input.petSpecies,
        name: DEFAULT_PET_NAME[input.petSpecies],
      },
    }),
  ]);
}
