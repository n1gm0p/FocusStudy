import { listCompletedFocusAnalyticsSessions } from "./repository";
import { computeFocusAnalytics } from "./analytics";
import { computeStreak } from "./streak";
import { focusDayIsoInTimeZone } from "./timezone";

export type FocusOverview = {
  focusedSecToday: number;
  sessionsToday: number;
  streakDays: number;
  longestStreakDays: number;
};

/** Everything the dashboard needs, derived from FocusSession rows only. */
export async function getFocusOverview(
  userId: string,
  now: Date = new Date(),
  timeZone: string = "UTC",
): Promise<FocusOverview> {
  const sessions = await listCompletedFocusAnalyticsSessions(userId);
  const analytics = computeFocusAnalytics(sessions, now, timeZone);
  const todayIso = focusDayIsoInTimeZone(now, timeZone);
  const streak = computeStreak(
    sessions.map((session) => session.startedAt),
    now,
    timeZone,
  );

  return {
    focusedSecToday: analytics.todaySec,
    sessionsToday: sessions.filter(
      (session) => focusDayIsoInTimeZone(session.startedAt, timeZone) === todayIso,
    ).length,
    streakDays: streak.current,
    longestStreakDays: streak.longest,
  };
}
