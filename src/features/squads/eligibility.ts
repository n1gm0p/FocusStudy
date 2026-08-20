import { getFocusOverview } from "@/features/focus/overview";
import { readClientTimeZone } from "@/features/focus/read-timezone";

import { isSquadEligible, SQUAD_ELIGIBILITY_ERROR } from "./schema";

/**
 * Gatekeeper: current focus streak in the viewer's `focus-tz` civil calendar.
 * Throws when the user is below the 3-day threshold.
 */
export async function verifySquadEligibility(userId: string): Promise<void> {
  const timeZone = await readClientTimeZone();
  const overview = await getFocusOverview(userId, new Date(), timeZone);

  if (!isSquadEligible(overview.streakDays)) {
    throw new Error(SQUAD_ELIGIBILITY_ERROR);
  }
}
