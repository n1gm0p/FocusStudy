import type { Prisma } from "@/generated/prisma/client";
import type { PetSpecies } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

type PetDb = Pick<Prisma.TransactionClient, "pet"> | typeof prisma;

export type PetSummaryData = {
  name: string;
  species: PetSpecies;
  experience: number;
};

export function getPet(userId: string): Promise<PetSummaryData | null> {
  return prisma.pet.findUnique({
    where: { userId },
    select: { name: true, species: true, experience: true },
  });
}

/** updateMany so a missing companion is a no-op rather than a thrown request. */
export async function addPetExperience(
  userId: string,
  xp: number,
  db: PetDb = prisma,
): Promise<void> {
  if (xp <= 0) {
    return;
  }

  await db.pet.updateMany({
    where: { userId },
    data: { experience: { increment: xp } },
  });
}

/** Steal XP without going below zero. Missing pet is a no-op. */
export async function subtractPetExperience(
  userId: string,
  xp: number,
  db: PetDb = prisma,
): Promise<void> {
  if (xp <= 0) {
    return;
  }

  const pet = await db.pet.findUnique({
    where: { userId },
    select: { experience: true },
  });

  if (!pet) {
    return;
  }

  await db.pet.updateMany({
    where: { userId },
    data: { experience: Math.max(0, pet.experience - xp) },
  });
}
