import { focusSessionXp } from "@/features/pet/progress";
import type { FocusMode } from "@/generated/prisma/enums";

const STORAGE_KEY = "focus-space:last-summary";

export type LocalFocusSummary = {
  localId: string;
  mode: FocusMode;
  taskName: string | null;
  plannedSec: number;
  elapsedSec: number;
  completed: boolean;
  xpEarned: number;
  savedAt: number;
};

let cachedRaw: string | null | undefined;
let cachedValue: LocalFocusSummary | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function parse(raw: string | null): LocalFocusSummary | null {
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as LocalFocusSummary;
  } catch {
    return null;
  }
}

export function subscribeLocalFocusSummary(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function getLocalFocusSummary(): LocalFocusSummary | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);

  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedValue = parse(raw);
  }

  return cachedValue;
}

export function getNoLocalFocusSummary(): null {
  return null;
}

export function writeLocalFocusSummary(
  input: Omit<LocalFocusSummary, "xpEarned" | "completed" | "savedAt"> & {
    completed?: boolean;
  },
): LocalFocusSummary {
  const completed =
    input.completed ?? input.elapsedSec >= input.plannedSec;
  const xpEarned =
    completed && input.mode === "FOCUS"
      ? focusSessionXp(input.elapsedSec)
      : 0;

  const summary: LocalFocusSummary = {
    localId: input.localId,
    mode: input.mode,
    taskName: input.taskName,
    plannedSec: input.plannedSec,
    elapsedSec: input.elapsedSec,
    completed,
    xpEarned,
    savedAt: Date.now(),
  };

  if (typeof window !== "undefined") {
    const raw = JSON.stringify(summary);
    window.localStorage.setItem(STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedValue = summary;
    emit();
  }

  return summary;
}
