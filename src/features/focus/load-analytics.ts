import { computeFocusAnalytics, type FocusAnalytics } from "./analytics";
import { listCompletedFocusAnalyticsSessions } from "./repository";

export type { FocusAnalytics };

/** Everything the analytics page needs, derived from FocusSession rows only. */
export async function getFocusAnalytics(
  userId: string,
  now: Date = new Date(),
  timeZone: string = "UTC",
): Promise<FocusAnalytics> {
  const sessions = await listCompletedFocusAnalyticsSessions(userId);

  return computeFocusAnalytics(sessions, now, timeZone);
}
