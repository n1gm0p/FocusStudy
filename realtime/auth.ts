import { parseCookie } from "cookie";
import { decode } from "next-auth/jwt";
import type { ExtendedError, Socket } from "socket.io";

import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from "@/lib/realtime/events";
import { sessionCookieName } from "@/lib/realtime/session-cookie";

type AuthedSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

function readAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be set (min 32 chars) for realtime auth");
  }

  return secret;
}

/**
 * Resolve Auth.js session identity from handshake.
 * Accepts httpOnly session cookie (browsers) or auth.token JWE (tests).
 * Never trusts a client-supplied userId.
 */
export async function resolveRealtimeUser(socket: AuthedSocket): Promise<{
  id: string;
  username: string;
} | null> {
  const secret = readAuthSecret();
  const cookieName = sessionCookieName();
  const headerCookie = socket.handshake.headers.cookie;
  const cookies = headerCookie ? parseCookie(headerCookie) : {};
  const fromCookie = cookies[cookieName];
  const fromAuth =
    typeof socket.handshake.auth?.token === "string"
      ? socket.handshake.auth.token
      : undefined;
  const raw = fromCookie || fromAuth;

  if (!raw) {
    return null;
  }

  const payload = await decode({
    token: raw,
    secret,
    salt: cookieName,
  });

  if (!payload?.sub || typeof payload.sub !== "string") {
    return null;
  }

  const username =
    typeof payload.username === "string" && payload.username.length > 0
      ? payload.username
      : "user";

  return { id: payload.sub, username };
}

export function createAuthMiddleware() {
  return async (
    socket: AuthedSocket,
    next: (error?: ExtendedError) => void,
  ) => {
    try {
      const user = await resolveRealtimeUser(socket);

      if (!user) {
        next(new Error("UNAUTHORIZED"));
        return;
      }

      socket.data.user = user;
      next();
    } catch {
      next(new Error("UNAUTHORIZED"));
    }
  };
}
