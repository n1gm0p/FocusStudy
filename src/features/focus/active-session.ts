import { activeFocusSchema, type ActiveFocus } from "./schema";

const STORAGE_KEY = "focus-space:active-session";

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), max);
}

/**
 * Remaining time is always derived from wall-clock timestamps, so a throttled
 * background tab or a page refresh cannot make the countdown drift.
 */
export function remainingSecOf(active: ActiveFocus, nowMs: number): number {
  if (active.endsAt === null) {
    return clamp(active.remainingSec, active.plannedSec);
  }

  return clamp(Math.round((active.endsAt - nowMs) / 1000), active.plannedSec);
}

export function elapsedSecOf(active: ActiveFocus, nowMs: number): number {
  return active.plannedSec - remainingSecOf(active, nowMs);
}

export function startActiveFocus(
  input: Pick<
    ActiveFocus,
    "mode" | "plannedSec" | "taskName" | "roomId" | "roomSlug"
  > & {
    deepSpace?: boolean;
  },
  nowMs: number,
): ActiveFocus {
  return {
    mode: input.mode,
    plannedSec: input.plannedSec,
    taskName: input.taskName,
    roomId: input.roomId ?? null,
    roomSlug: input.roomSlug ?? null,
    deepSpace: input.deepSpace ?? false,
    deepSpaceBroken: false,
    clientId: crypto.randomUUID(),
    startedAt: nowMs,
    endsAt: nowMs + input.plannedSec * 1000,
    remainingSec: input.plannedSec,
  };
}

export function pauseActiveFocus(
  active: ActiveFocus,
  nowMs: number,
): ActiveFocus {
  if (active.deepSpace) {
    return active;
  }

  return {
    ...active,
    roomId: active.roomId ?? null,
    roomSlug: active.roomSlug ?? null,
    endsAt: null,
    remainingSec: remainingSecOf(active, nowMs),
  };
}

export function resumeActiveFocus(
  active: ActiveFocus,
  nowMs: number,
): ActiveFocus {
  if (active.deepSpace) {
    return active;
  }

  const remainingSec = remainingSecOf(active, nowMs);

  return {
    ...active,
    roomId: active.roomId ?? null,
    roomSlug: active.roomSlug ?? null,
    remainingSec,
    endsAt: nowMs + remainingSec * 1000,
  };
}

export function breakDeepSpaceFocus(
  active: ActiveFocus,
  nowMs: number,
): ActiveFocus {
  return {
    ...active,
    endsAt: null,
    remainingSec: remainingSecOf(active, nowMs),
    deepSpaceBroken: true,
  };
}

/** Back to a full, paused clock — the plan itself is kept. */
export function resetActiveFocus(
  active: ActiveFocus,
  nowMs: number,
): ActiveFocus {
  return {
    ...active,
    roomId: active.roomId ?? null,
    roomSlug: active.roomSlug ?? null,
    clientId: crypto.randomUUID(),
    startedAt: nowMs,
    endsAt: null,
    remainingSec: active.plannedSec,
    deepSpaceBroken: false,
  };
}

function parse(
  raw: string | null,
): { value: ActiveFocus; migrated: boolean } | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed = activeFocusSchema.safeParse(JSON.parse(raw));

    if (!parsed.success) {
      return null;
    }

    const migrated = !parsed.data.clientId;

    return {
      value: {
        ...parsed.data,
        clientId: parsed.data.clientId ?? crypto.randomUUID(),
      },
      migrated,
    };
  } catch {
    return null;
  }
}

// The snapshot is cached so repeated reads return the same object, which is
// what useSyncExternalStore needs to avoid re-rendering forever.
let cachedRaw: string | null = null;
let cachedValue: ActiveFocus | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeActiveFocus(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function getActiveFocus(): ActiveFocus | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);

  if (raw !== cachedRaw) {
    cachedRaw = raw;
    const parsed = parse(raw);

    if (parsed) {
      if (parsed.migrated) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed.value));
        cachedRaw = window.localStorage.getItem(STORAGE_KEY);
      }
      cachedValue = parsed.value;
    } else {
      cachedValue = null;
    }
  }

  return cachedValue;
}

/** Nothing is in progress as far as the server is concerned. */
export function getNoActiveFocus(): null {
  return null;
}

export function writeActiveFocus(active: ActiveFocus): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(active));
  emit();
}

export function clearActiveFocus(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(STORAGE_KEY);
  emit();
}
