import type { PetSpecies } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export type UserSearchHit = {
  username: string;
  avatarUrl: string | null;
  pet: {
    name: string;
    species: PetSpecies;
  } | null;
};

/** Case-insensitive username contains — usernames are stored lowercase. */
export function searchUsersByUsername(
  query: string,
  take = 20,
): Promise<UserSearchHit[]> {
  return prisma.user.findMany({
    where: {
      username: { contains: query },
    },
    select: {
      username: true,
      avatarUrl: true,
      pet: { select: { name: true, species: true } },
    },
    orderBy: { username: "asc" },
    take,
  });
}
