import { z } from "zod";

import {
  containsProfanity,
  RESTRICTED_USERNAME_MESSAGE,
} from "@/lib/validations/profanity";

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

/** Lowercased on the way in so uniqueness cannot be bypassed by casing. */
const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(
    z
      .string()
      .min(3, "Username must contain at least 3 characters")
      .max(30, "Username must contain at most 30 characters")
      .regex(
        /^[a-z0-9_]+$/,
        "Username may only contain letters, digits and underscores",
      )
      .refine((value) => !containsProfanity(value), {
        message: RESTRICTED_USERNAME_MESSAGE,
      }),
  );

// 72 bytes is the practical ceiling we accept; Argon2id itself has no such limit.
const passwordSchema = z
  .string()
  .min(8, "Password must contain at least 8 characters")
  .max(72);

export const signInSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const signUpSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  password: passwordSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1).max(128),
  newPassword: passwordSchema,
});

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
