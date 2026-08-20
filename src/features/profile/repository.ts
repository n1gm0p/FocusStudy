import type { ProfileCustomizationInput } from "./schema";
import { prisma } from "@/lib/prisma";
import type { ProfileCustomization } from "./customization";

export type PublicUser = {
  id: string;
  username: string;
  warnings: number;
  avatarUrl: string | null;
} & ProfileCustomization;

const customizationSelect = {
  id: true,
  username: true,
  warnings: true,
  status: true,
  bio: true,
  interest: true,
  avatarUrl: true,
  telegramUsername: true,
  instagramUsername: true,
  tiktokUsername: true,
} as const;

/** Public lookup by username — never returns secrets. */
export function findPublicUserByUsername(
  username: string,
): Promise<PublicUser | null> {
  return prisma.user.findUnique({
    where: { username },
    select: customizationSelect,
  });
}

export async function updateUserCustomization(
  userId: string,
  data: ProfileCustomizationInput,
): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      status: data.status,
      bio: data.bio,
      interest: data.interest,
      telegramUsername: data.telegramUsername,
      instagramUsername: data.instagramUsername,
      tiktokUsername: data.tiktokUsername,
    },
  });
}

export async function updateUserAvatar(
  userId: string,
  avatarUrl: string,
): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { avatarUrl },
  });
}
