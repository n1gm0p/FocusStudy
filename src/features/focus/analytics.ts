/**
 * Focus analytics derived only from completed FOCUS sessions.
 * Pure functions — safe to unit-test without Prisma.
 * Day buckets use the viewer's IANA time zone; instants stay UTC.
 */

import {
  focusDayIsoInTimeZone,
  startOfWeekIso,
} from "./timezone";

export type AnalyticsSession = {
  startedAt: Date;
  elapsedSec: number;
};

export type BestFocusDay = {
  /** Civil day at noon UTC (stable to format in any zone). */
  date: Date;
  focusedSec: number;
};

export type FocusAnalytics = {
  todaySec: number;
  weekSec: number;
  totalSec: number;
  totalSessions: number;
  /** Whole minutes; null when there are no sessions (avoids divide-by-zero). */
  averageSessionMin: number | null;
  bestDay: BestFocusDay | null;
};

/** Intensity for profile activity cells (hours focused that day). */
export type FocusActivityLevel = 0 | 1 | 2 | 3;

function noonUtcFromIsoDay(isoDay: string): Date {
  return new Date(`${isoDay}T12:00:00.000Z`);
}

export function sumFocusedSec(sessions: AnalyticsSession[]): number {
  return sessions.reduce((sum, session) => sum + session.elapsedSec, 0);
}

/** Average length in whole minutes; null when the list is empty. */
export function averageSessionMinutes(
  sessions: AnalyticsSession[],
): number | null {
  if (sessions.length === 0) {
    return null;
  }

  const averageSec = sumFocusedSec(sessions) / sessions.length;

  if (!Number.isFinite(averageSec)) {
    return null;
  }

  return Math.round(averageSec / 60);
}

/** Calendar day with the most focused seconds; ties keep the most recent day. */
export function bestFocusDay(
  sessions: AnalyticsSession[],
  timeZone: string,
): BestFocusDay | null {
  if (sessions.length === 0) {
    return null;
  }

  const byDay = new Map<string, number>();

  for (const session of sessions) {
    const key = focusDayIsoInTimeZone(session.startedAt, timeZone);
    byDay.set(key, (byDay.get(key) ?? 0) + session.elapsedSec);
  }

  let bestKey: string | null = null;
  let bestSec = -1;

  for (const [key, focusedSec] of byDay) {
    if (
      focusedSec > bestSec ||
      (focusedSec === bestSec && bestKey !== null && key > bestKey)
    ) {
      bestKey = key;
      bestSec = focusedSec;
    }
  }

  if (bestKey === null) {
    return null;
  }

  return { date: noonUtcFromIsoDay(bestKey), focusedSec: bestSec };
}

/** Seconds focused per civil day (`YYYY-MM-DD`) in `timeZone`. */
export function dailyFocusedSecByIsoDay(
  sessions: AnalyticsSession[],
  timeZone: string,
): Record<string, number> {
  const byDay: Record<string, number> = {};

  for (const session of sessions) {
    const key = focusDayIsoInTimeZone(session.startedAt, timeZone);
    byDay[key] = (byDay[key] ?? 0) + session.elapsedSec;
  }

  return byDay;
}

/**
 * 0 — under 1h (empty)
 * 1 — 1–3h `#adb5bd`
 * 2 — 4–6h `#6c757d`
 * 3 — 7h+ `#495057`
 */
export function focusActivityLevel(focusedSec: number): FocusActivityLevel {
  const hours = focusedSec / 3600;

  if (hours >= 7) {
    return 3;
  }

  if (hours >= 4) {
    return 2;
  }

  if (hours >= 1) {
    return 1;
  }

  return 0;
}

/** Everything the analytics page needs from completed FOCUS rows. */
export function computeFocusAnalytics(
  sessions: AnalyticsSession[],
  now: Date,
  timeZone: string,
): FocusAnalytics {
  const todayIso = focusDayIsoInTimeZone(now, timeZone);
  const weekStartIso = startOfWeekIso(now, timeZone);
  let todaySec = 0;
  let weekSec = 0;

  for (const session of sessions) {
    const day = focusDayIsoInTimeZone(session.startedAt, timeZone);

    if (day === todayIso) {
      todaySec += session.elapsedSec;
    }

    if (day >= weekStartIso && day <= todayIso) {
      weekSec += session.elapsedSec;
    }
  }

  return {
    todaySec,
    weekSec,
    totalSec: sumFocusedSec(sessions),
    totalSessions: sessions.length,
    averageSessionMin: averageSessionMinutes(sessions),
    bestDay: bestFocusDay(sessions, timeZone),
  };
}
