/**
 * Pure rules for accepting a finished focus session from the client.
 * Keeps XP / streak / trust gates from trusting unbounded client claims.
 */

import { MAX_PLANNED_SEC, MIN_PLANNED_SEC } from "./schema";

/** Allow a few minutes of clock skew between client and server. */
export const SESSION_CLOCK_SKEW_MS = 5 * 60 * 1000;

/**
 * A session may include long pauses; still reject absurdly old starts
 * (blocks bulk backdated farming).
 */
export const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Soft anti-farm cap: completed FOCUS credited per UTC day. */
export const MAX_COMPLETED_FOCUS_SEC_PER_UTC_DAY = 12 * 60 * 60;

/** Hard per-request cap — one session cannot claim more than 4 hours. */
export const MAX_ELAPSED_SEC_PER_REQUEST = MAX_PLANNED_SEC;

export type SessionTimingInput = {
  plannedSec: number;
  elapsedSec: number;
  startedAtMs: number;
};

export type SessionTimingResult =
  | {
      ok: true;
      completed: boolean;
      creditedSec: number;
      /** elapsedSec after clamping to plannedSec (never exceeds the plan). */
      elapsedSec: number;
      /** startedAt + elapsed — persisted as completedAt when the run finished. */
      completedAtMs: number;
    }
  | { ok: false; error: string };

/**
 * Validate planned/elapsed/start bounds.
 * Does not require startedAt+elapsed≈now (pauses are allowed).
 */
export function evaluateSessionTiming(
  input: SessionTimingInput,
  nowMs: number = Date.now(),
): SessionTimingResult {
  const { plannedSec, elapsedSec, startedAtMs } = input;

  if (
    !Number.isInteger(plannedSec) ||
    plannedSec < MIN_PLANNED_SEC ||
    plannedSec > MAX_PLANNED_SEC
  ) {
    return { ok: false, error: "Invalid planned duration" };
  }

  if (!Number.isInteger(elapsedSec) || elapsedSec < 1) {
    return { ok: false, error: "Invalid elapsed duration" };
  }

  if (elapsedSec > MAX_ELAPSED_SEC_PER_REQUEST) {
    return { ok: false, error: "Session exceeds maximum duration" };
  }

  const boundedElapsedSec = Math.min(elapsedSec, plannedSec);

  if (!Number.isInteger(startedAtMs) || startedAtMs <= 0) {
    return { ok: false, error: "Invalid start time" };
  }

  if (startedAtMs > nowMs + SESSION_CLOCK_SKEW_MS) {
    return { ok: false, error: "Start time is in the future" };
  }

  if (nowMs - startedAtMs > SESSION_MAX_AGE_MS + SESSION_CLOCK_SKEW_MS) {
    return { ok: false, error: "Session is too old to sync" };
  }

  const completedAtMs = startedAtMs + boundedElapsedSec * 1000;

  if (completedAtMs > nowMs + SESSION_CLOCK_SKEW_MS) {
    return { ok: false, error: "Session end is in the future" };
  }

  const completed = boundedElapsedSec >= plannedSec;

  return {
    ok: true,
    completed,
    creditedSec: completed ? plannedSec : 0,
    elapsedSec: boundedElapsedSec,
    completedAtMs,
  };
}

/** UTC calendar day key `YYYY-MM-DD` — same on server and in the browser grid. */
export function focusDayIsoUtc(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/** UTC day key used by streak math (year-monthIndex-day). */
export function focusDayKeyUtc(date: Date): string {
  return `${date.getUTCFullYear()}-${date.getUTCMonth()}-${date.getUTCDate()}`;
}

export function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}
