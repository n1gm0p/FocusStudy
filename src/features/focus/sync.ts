import { localDb, type LocalFocusSession } from "@/lib/local-db";

import { saveFocusSessionAction } from "./actions";

const SYNC_LOCK = "focus-space-sync";
const FINISH_LOCK = "focus-space-finish";
/** Cross-tab lock for timer complete — distinct from Dexie persist lock. */
export const FOCUS_FINISH_LOCK = "focus-finish-lock";

let flushing: Promise<number> | null = null;
/** Local ids currently being pushed by the timer itself — skip them in flush. */
const inFlightIds = new Set<string>();

type SyncPayload = {
  mode: LocalFocusSession["mode"];
  plannedSec: number;
  elapsedSec: number;
  startedAt: number;
  taskName: string | null;
  clientId: string;
  roomId: string | null;
};

function isOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

async function pushToServer(payload: SyncPayload): Promise<boolean> {
  if (!isOnline()) {
    return false;
  }

  try {
    const result = await saveFocusSessionAction({
      mode: payload.mode,
      plannedSec: payload.plannedSec,
      elapsedSec: payload.elapsedSec,
      startedAt: new Date(payload.startedAt).toISOString(),
      taskName: payload.taskName,
      clientId: payload.clientId,
      roomId: payload.roomId,
    });

    return result.ok;
  } catch {
    // Network / auth blips must leave the Dexie row pending, never throw.
    return false;
  }
}

async function withLock<T>(name: string, work: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request(name, work);
  }

  return work();
}

/** Serialize complete across tabs. Falls back to unlocked work if Locks API is missing. */
export function withFocusFinishLock<T>(work: () => Promise<T>): Promise<T> {
  return withLock(FOCUS_FINISH_LOCK, work);
}

/**
 * Record a finished session in IndexedDB first, then try the server. The local
 * row is the source of truth if the network is down.
 * `clientId` must be stable across tabs for the same ActiveFocus.
 */
export async function persistLocalFocusSession(
  session: Omit<LocalFocusSession, "syncedAt"> & { id?: string },
): Promise<{ synced: boolean; localId: string }> {
  return withLock(FINISH_LOCK, async () => {
    const id = session.id ?? crypto.randomUUID();
    inFlightIds.add(id);

    try {
      const existing = await localDb.focusSessions.get(id);

      if (existing) {
        if (existing.syncedAt > 0) {
          return { synced: true, localId: id };
        }

        const synced = await pushToServer({
          mode: existing.mode,
          plannedSec: existing.plannedSec,
          elapsedSec: existing.elapsedSec,
          startedAt: existing.startedAt,
          taskName: existing.taskName,
          clientId: id,
          roomId: existing.roomId ?? null,
        });

        if (synced) {
          await localDb.focusSessions.update(id, { syncedAt: Date.now() });
        }

        return { synced, localId: id };
      }

      await localDb.focusSessions.add({
        mode: session.mode,
        plannedSec: session.plannedSec,
        elapsedSec: session.elapsedSec,
        startedAt: session.startedAt,
        taskName: session.taskName,
        roomId: session.roomId ?? null,
        id,
        syncedAt: 0,
      });

      const synced = await pushToServer({
        mode: session.mode,
        plannedSec: session.plannedSec,
        elapsedSec: session.elapsedSec,
        startedAt: session.startedAt,
        taskName: session.taskName,
        clientId: id,
        roomId: session.roomId ?? null,
      });

      if (synced) {
        await localDb.focusSessions.update(id, { syncedAt: Date.now() });
      }

      return { synced, localId: id };
    } finally {
      inFlightIds.delete(id);
    }
  });
}

/**
 * Push every session that was recorded locally but never reached the server.
 * Safe to call often: one in-flight flush is shared, Web Locks serialize tabs,
 * and clientId makes the server insert idempotent.
 */
export function flushPendingFocusSessions(): Promise<number> {
  if (!flushing) {
    flushing = runFlush().finally(() => {
      flushing = null;
    });
  }

  return flushing;
}

async function runFlush(): Promise<number> {
  if (!isOnline()) {
    return 0;
  }

  return withLock(SYNC_LOCK, async () => {
    const abandoned = await localDb.focusSessions
      .where("syncedAt")
      .equals(-1)
      .toArray();

    for (const row of abandoned) {
      if (!inFlightIds.has(row.id)) {
        await localDb.focusSessions.update(row.id, { syncedAt: 0 });
      }
    }

    const pending = await localDb.focusSessions
      .where("syncedAt")
      .equals(0)
      .toArray();

    let synced = 0;

    for (const session of pending) {
      if (inFlightIds.has(session.id)) {
        continue;
      }

      const claimed = await localDb.focusSessions.update(session.id, {
        syncedAt: -1,
      });

      if (claimed === 0) {
        continue;
      }

      const ok = await pushToServer({
        mode: session.mode,
        plannedSec: session.plannedSec,
        elapsedSec: session.elapsedSec,
        startedAt: session.startedAt,
        taskName: session.taskName ?? null,
        clientId: session.id,
        roomId: session.roomId ?? null,
      });

      if (!ok) {
        await localDb.focusSessions.update(session.id, { syncedAt: 0 });
        break;
      }

      await localDb.focusSessions.update(session.id, { syncedAt: Date.now() });
      synced += 1;
    }

    return synced;
  });
}
