import { z } from "zod";

import { roomIdSchema } from "@/features/rooms/schema";

export const SQUAD_MIN_STREAK = 3;
export const SQUAD_MIN_CAPACITY = 2;
export const SQUAD_MAX_CAPACITY = 4;
export const SQUAD_CHAT_HISTORY = 100;
export const MAX_SQUAD_MESSAGE_LENGTH = 500;

export const SQUAD_ELIGIBILITY_ERROR =
  "You need at least a 3-day focus streak to join or create a Squad.";

export const SQUAD_STATUS_ACTIVE = "ACTIVE";
export const SQUAD_STATUS_FROZEN = "FROZEN";

export type SquadStatus =
  | typeof SQUAD_STATUS_ACTIVE
  | typeof SQUAD_STATUS_FROZEN;

export function isSquadFrozen(status: string): boolean {
  return status === SQUAD_STATUS_FROZEN;
}

export function isSquadEligible(streakDays: number): boolean {
  return streakDays >= SQUAD_MIN_STREAK;
}

export const createSquadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name is too short")
    .max(40, "Name is too long"),
  capacity: z
    .int()
    .min(SQUAD_MIN_CAPACITY)
    .max(SQUAD_MAX_CAPACITY),
});

export type CreateSquadInput = z.infer<typeof createSquadSchema>;

export const joinSquadSchema = z.object({
  roomId: roomIdSchema,
});

export const leaveSquadSchema = joinSquadSchema;

export const sendSquadMessageSchema = z.object({
  roomId: roomIdSchema,
  content: z
    .string()
    .trim()
    .min(1, "Message is empty")
    .max(MAX_SQUAD_MESSAGE_LENGTH),
  replyToId: z.string().trim().min(1).max(64).optional(),
});
