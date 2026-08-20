import { env } from "@/lib/env";
import { getSessionUser, type SessionUser } from "@/lib/auth/session";

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email || !env.ADMIN_EMAIL) {
    return false;
  }

  return email.trim().toLowerCase() === env.ADMIN_EMAIL.toLowerCase();
}

/** Signed-in admin, or null. Never throws or redirects — callers decide 404 vs forbidden. */
export async function getAdminUser(): Promise<SessionUser | null> {
  const user = await getSessionUser();

  if (!user || !isAdminEmail(user.email)) {
    return null;
  }

  return user;
}
