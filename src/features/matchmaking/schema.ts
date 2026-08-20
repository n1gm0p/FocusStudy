import { z } from "zod";

import { MATCH_TAGS } from "./tags";

export const MATCH_DECK_SIZE = 10;
export const MATCH_CANDIDATE_POOL = 80;
export const MATCHED_SQUAD_NAME = "Focus Duo";
export const MATCH_BIO_MAX = 100;

export const STUDY_LEVELS = [
  "School",
  "College",
  "University",
  "Work",
] as const;

export type StudyLevel = (typeof STUDY_LEVELS)[number];

export const DAILY_GOAL_OPTIONS = [
  { hours: 2, label: "1–2h" },
  { hours: 4, label: "3–4h" },
  { hours: 5, label: "5h+" },
] as const;

export const processSwipeSchema = z.object({
  targetId: z.string().trim().min(1).max(64),
  isLike: z.boolean(),
});

export type ProcessSwipeInput = z.infer<typeof processSwipeSchema>;

export const updateMatchProfileSchema = z.object({
  age: z.int().min(13).max(99),
  studyLevel: z.enum(STUDY_LEVELS),
  dailyGoalHours: z.int().min(1).max(12),
  tags: z
    .array(z.enum(MATCH_TAGS))
    .max(MATCH_TAGS.length)
    .transform((value) => [...new Set(value)]),
  bio: z
    .union([z.string(), z.null()])
    .transform((value) => {
      if (value === null) {
        return null;
      }

      const trimmed = value.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .pipe(z.string().max(MATCH_BIO_MAX).nullable()),
});

export type UpdateMatchProfileInput = z.infer<typeof updateMatchProfileSchema>;
