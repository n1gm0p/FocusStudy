"use client";

import {
  connectRealtime,
  realtimeUrl,
  type FocusRealtimeSocket,
} from "@/lib/realtime/client";

/** Survive React Strict Mode's immediate unmount/remount in development. */
const RELEASE_DELAY_MS = 400;

let socket: FocusRealtimeSocket | null = null;
let refCount = 0;
let releaseTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * One browser Socket.IO connection, shared by every hook.
 * Hooks must `off` their own listeners — never `removeAllListeners`.
 */
export function acquireRealtimeSocket(): FocusRealtimeSocket {
  if (releaseTimer) {
    clearTimeout(releaseTimer);
    releaseTimer = null;
  }

  if (!socket) {
    socket = connectRealtime({ url: realtimeUrl() });
  }

  refCount += 1;

  if (!socket.connected) {
    socket.connect();
  }

  return socket;
}

export function releaseRealtimeSocket(): void {
  refCount = Math.max(0, refCount - 1);

  if (refCount > 0 || !socket) {
    return;
  }

  const current = socket;

  releaseTimer = setTimeout(() => {
    releaseTimer = null;

    if (refCount > 0) {
      return;
    }

    current.disconnect();
  }, RELEASE_DELAY_MS);
}
