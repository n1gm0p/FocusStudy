/**
 * Streak is derived only from completed FOCUS civil days in the viewer's zone.
 * Pure functions — safe to unit-test without Prisma.
 */

import { addIsoDay, focusDayIsoInTimeZone } from "./timezone";

export type StreakResult = {
  current: number;
  longest: number;
};

function uniqueDayKeys(dates: Date[], timeZone: string): string[] {
  return [...new Set(dates.map((date) => focusDayIsoInTimeZone(date, timeZone)))].sort();
}

/**
 * Current streak in the viewer's civil calendar.
 *
 * - Only the supplied dates count (callers must pass completed FOCUS only).
 * - Several sessions on one day still count as one day.
 * - If today has no session yet, today does not break the streak — counting
 *   starts from yesterday.
 * - Any other missing day ends the run.
 */
export function computeCurrentStreak(
  dates: Date[],
  now: Date,
  timeZone: string,
): number {
  if (dates.length === 0) {
    return 0;
  }

  const activeDays = new Set(uniqueDayKeys(dates, timeZone));
  let cursor = focusDayIsoInTimeZone(now, timeZone);

  if (!activeDays.has(cursor)) {
    cursor = addIsoDay(cursor, -1);
  }

  let streak = 0;

  while (activeDays.has(cursor)) {
    streak += 1;
    cursor = addIsoDay(cursor, -1);
  }

  return streak;
}

/**
 * Longest consecutive run of active civil days among the supplied
 * completed-session dates.
 */
export function computeLongestStreak(dates: Date[], timeZone: string): number {
  if (dates.length === 0) {
    return 0;
  }

  const keys = uniqueDayKeys(dates, timeZone);

  let longest = 1;
  let run = 1;

  for (let index = 1; index < keys.length; index += 1) {
    const previous = keys[index - 1]!;
    const current = keys[index]!;

    if (current === addIsoDay(previous, 1)) {
      run += 1;
      longest = Math.max(longest, run);
    } else {
      run = 1;
    }
  }

  return longest;
}

export function computeStreak(
  dates: Date[],
  now: Date,
  timeZone: string,
): StreakResult {
  return {
    current: computeCurrentStreak(dates, now, timeZone),
    longest: computeLongestStreak(dates, timeZone),
  };
}
