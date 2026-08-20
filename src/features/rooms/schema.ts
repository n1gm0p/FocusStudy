import { z } from "zod";

/** Letters, digits, hyphen, underscore only — no spaces or URL-breaking chars. */
export const SAFE_SLUG_REGEX = /^[a-zA-Z0-9_-]+$/;

export const roomSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(
    z
      .string()
      .min(2)
      .max(48)
      .regex(SAFE_SLUG_REGEX, "Use letters, numbers, hyphens, or underscores"),
  );

export const roomIdSchema = z.string().trim().min(1).max(64);

export const beginRoomFocusSchema = z.object({
  roomId: roomIdSchema,
  plannedSec: z.int().min(60).max(4 * 60 * 60),
  taskName: z
    .string()
    .trim()
    .max(80)
    .nullable()
    .optional()
    .transform((value) => value || null),
});

export type BeginRoomFocusInput = z.infer<typeof beginRoomFocusSchema>;

export const createCustomRoomSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name is too short")
    .max(50, "Name is too long"),
  description: z
    .union([z.string(), z.null()])
    .transform((value) => {
      if (value === null) {
        return null;
      }

      const trimmed = value.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .pipe(z.string().max(255).nullable()),
});

export type CreateCustomRoomInput = z.infer<typeof createCustomRoomSchema>;

export const updateRoomSettingsSchema = z.object({
  roomId: roomIdSchema,
  showLeaderboard: z.boolean().optional(),
  defaultFocusSec: z
    .int()
    .min(60)
    .max(4 * 60 * 60)
    .optional(),
});

export type UpdateRoomSettingsInput = z.infer<typeof updateRoomSettingsSchema>;
