import NextAuth from "next-auth";

import { authConfig } from "@/lib/auth/config";

/**
 * Session gate only — this file stays Prisma-free so it can run in the proxy.
 * `isOnboarded` is enforced in `(app)` / `(focus)` layouts against the database.
 * `/onboarding` stays in the matcher so initiation requires a session.
 * `/u/*` is omitted so public profiles remain reachable before initiation.
 */
export default NextAuth(authConfig).auth;

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/focus/:path*",
    "/analytics",
    "/search",
    "/notifications",
    "/rooms",
    "/rooms/:path*",
    "/channels",
    "/channels/:path*",
    "/c/:path*",
    "/match",
    "/leaderboard",
    "/onboarding",
  ],
};
