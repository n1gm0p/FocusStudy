import {
  REALTIME_DEFAULT_PORT,
  type FeedSignalBody,
  type RoomNewMessagePayload,
  type UserSignalEvent,
  type UserSignalPayload,
} from "@/lib/realtime/events";

function realtimeOrigin(): string {
  return (
    process.env["NEXT_PUBLIC_REALTIME_URL"] ??
    `http://localhost:${REALTIME_DEFAULT_PORT}`
  );
}

/**
 * Ping a user's Socket.IO inbox from a Server Action.
 * No-ops if the realtime process is down — Postgres remains the source of truth.
 */
export async function signalUser(
  targetUserId: string,
  event: UserSignalEvent,
  payload?: UserSignalPayload,
): Promise<void> {
  const secret = process.env["AUTH_SECRET"];

  if (!targetUserId || !secret) {
    return;
  }

  try {
    await fetch(`${realtimeOrigin()}/signal`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ targetUserId, event, ...payload }),
      signal: AbortSignal.timeout(1500),
    });
  } catch {
    // Realtime is optional. Live UI just stays stale until the next navigation.
  }
}

/** Ping sockets in a squad room. No-ops if realtime is down. */
export async function signalSquadInvalidate(roomId: string): Promise<void> {
  const secret = process.env["AUTH_SECRET"];

  if (!roomId || !secret) {
    return;
  }

  try {
    await fetch(`${realtimeOrigin()}/signal`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ event: "squad:invalidate", roomId }),
      signal: AbortSignal.timeout(1500),
    });
  } catch {
    // Realtime is optional. Postgres remains the source of truth.
  }
}

/** Broadcast a new room/squad chat message. No-ops if realtime is down. */
export async function signalRoomNewMessage(
  roomId: string,
  message: RoomNewMessagePayload,
): Promise<void> {
  const secret = process.env["AUTH_SECRET"];

  if (!roomId || !message.id || !secret) {
    return;
  }

  try {
    await fetch(`${realtimeOrigin()}/signal`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ event: "room:new_message", roomId, message }),
      signal: AbortSignal.timeout(1500),
    });
  } catch {
    // Realtime is optional. Postgres remains the source of truth.
  }
}

/** Broadcast a channel feed event. No-ops if realtime is down. */
export async function signalFeed(body: FeedSignalBody): Promise<void> {
  const secret = process.env["AUTH_SECRET"];

  if (!body.channelId || !secret) {
    return;
  }

  try {
    await fetch(`${realtimeOrigin()}/signal`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(1500),
    });
  } catch {
    // Realtime is optional. Live UI just stays stale until the next navigation.
  }
}

/** Ask channel feed viewers to refresh. No-ops if realtime is down. */
export async function signalChannelInvalidate(
  channelId: string,
): Promise<void> {
  const secret = process.env["AUTH_SECRET"];

  if (!channelId || !secret) {
    return;
  }

  try {
    await fetch(`${realtimeOrigin()}/signal`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ event: "channel:invalidate", channelId }),
      signal: AbortSignal.timeout(1500),
    });
  } catch {
    // Realtime is optional. Postgres remains the source of truth.
  }
}
