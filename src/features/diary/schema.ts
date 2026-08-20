import { z } from "zod";

/** Seconds of completed FOCUS required to unlock today's diary (120 minutes). */
export const DIARY_UNLOCK_SEC = 120 * 60;

export const MAX_REFLECTION_LENGTH = 1_000;

export const createDailyReflectionSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Reflection is empty")
    .max(MAX_REFLECTION_LENGTH),
});

export type CreateDailyReflectionInput = z.infer<
  typeof createDailyReflectionSchema
>;
