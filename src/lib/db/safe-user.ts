import { type Prisma } from "@/generated/prisma/client";

/**
 * Public user shape that is safe to send to client payloads.
 * Never include secrets like email/passwordHash/timezone.
 */
export const safeUserSelect = {
  id: true,
  username: true,
  avatarUrl: true,
} as const satisfies Prisma.UserSelect;

export const safeUserWithPetSelect = {
  ...safeUserSelect,
  pet: { select: { name: true, species: true, experience: true } },
} as const satisfies Prisma.UserSelect;

