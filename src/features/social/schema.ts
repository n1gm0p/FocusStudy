import { z } from "zod";

/** Target profile identified by public username. */
export const socialUsernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(
    z
      .string()
      .min(3)
      .max(30)
      .regex(/^[a-z0-9_]+$/),
  );

export type SocialUsername = z.infer<typeof socialUsernameSchema>;
