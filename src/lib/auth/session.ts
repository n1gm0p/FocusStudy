import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";

export type SessionUser = {
  id: string;
  username: string;
  email: string | null;
};

/** The only source of truth for "who is asking" — never a client-supplied id. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  const user = session?.user;

  if (!user?.id || !user.username) {
    return null;
  }

  return { id: user.id, username: user.username, email: user.email ?? null };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();

  if (!user) {
    redirect("/sign-in");
  }

  return user;
}
