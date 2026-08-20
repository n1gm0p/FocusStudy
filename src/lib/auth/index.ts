import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { findCredentialsByEmail } from "@/features/auth/repository";
import { signInSchema } from "@/features/auth/schema";
import { burnPasswordTiming, verifyPassword } from "@/lib/password";

import { authConfig } from "./config";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (raw) => {
        const parsed = signInSchema.safeParse(raw);

        if (!parsed.success) {
          return null;
        }

        const user = await findCredentialsByEmail(parsed.data.email);

        if (!user) {
          await burnPasswordTiming(parsed.data.password);

          return null;
        }

        const passwordMatches = await verifyPassword(
          parsed.data.password,
          user.passwordHash,
        );

        if (!passwordMatches) {
          return null;
        }

        return { id: user.id, email: user.email, username: user.username };
      },
    }),
  ],
});
