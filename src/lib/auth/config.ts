import type { NextAuthConfig } from "next-auth";

const useSecureCookies = process.env["NODE_ENV"] === "production";

const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30;

/**
 * Runtime-agnostic half of the Auth.js setup: no Prisma, no Argon2, so it can
 * also run inside the proxy that guards authenticated routes.
 */
export const authConfig = {
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_SEC },
  pages: { signIn: "/sign-in" },
  providers: [],
  cookies: {
    sessionToken: {
      name: `${useSecureCookies ? "__Secure-" : ""}authjs.session-token`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: useSecureCookies,
      },
    },
  },
  callbacks: {
    authorized: ({ auth }) => Boolean(auth?.user),
    jwt: ({ token, user }) => {
      if (user) {
        token.username = user.username;
        token.email = user.email;
      }

      return token;
    },
    session: ({ session, token }) => {
      if (token.sub) {
        session.user.id = token.sub;
      }

      if (token.username) {
        session.user.username = token.username;
      }

      if (typeof token.email === "string") {
        session.user.email = token.email;
      }

      return session;
    },
  },
} satisfies NextAuthConfig;
