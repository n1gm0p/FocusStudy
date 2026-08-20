import { z } from "zod";

import { INTEREST_TAGS } from "@/config/interests";

export const focusStatusSchema = z.enum([
  "IN_FOCUS",
  "GETTING_READY",
  "ON_BREAK",
  "QUIET_MODE",
]);

export const interestBadgeSchema = z.enum(INTEREST_TAGS);

/** Username only — strips leading @ and empty → null. */
const socialUsernameSchema = z
  .union([z.string(), z.null()])
  .transform((value) => {
    if (value === null) {
      return null;
    }

    const trimmed = value.trim().replace(/^@+/, "");
    return trimmed.length === 0 ? null : trimmed;
  })
  .pipe(z.string().max(50).nullable());

export const profileCustomizationSchema = z.object({
  status: focusStatusSchema.nullable(),
  bio: z
    .union([z.string(), z.null()])
    .transform((value) => {
      if (value === null) {
        return null;
      }

      const trimmed = value.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .pipe(z.string().max(60).nullable()),
  interest: interestBadgeSchema.nullable(),
  telegramUsername: socialUsernameSchema,
  instagramUsername: socialUsernameSchema,
  tiktokUsername: socialUsernameSchema,
});

export type ProfileCustomizationInput = z.infer<
  typeof profileCustomizationSchema
>;

/** JPEG data URL from the client canvas (300×300). */
export const avatarDataUrlSchema = z
  .string()
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/, "Invalid image")
  .max(200_000, "Image is too large");
