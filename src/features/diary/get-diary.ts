import {
  focusDayIsoInTimeZone,
  zonedDayRange,
} from "@/features/focus/timezone";

import {
  findReflectionForLocalDate,
  sumCompletedFocusSecInRange,
} from "./repository";
import { DIARY_UNLOCK_SEC } from "./schema";

export type DiaryPage = {
  focusedSec: number;
  unlockSec: number;
  unlocked: boolean;
  entry: { content: string } | null;
};

export async function getDiaryPage(
  userId: string,
  timeZone: string,
  now: Date = new Date(),
): Promise<DiaryPage> {
  const localDate = focusDayIsoInTimeZone(now, timeZone);
  const { start, end } = zonedDayRange(localDate, timeZone);
  const [focusedSec, entry] = await Promise.all([
    sumCompletedFocusSecInRange(userId, start, end),
    findReflectionForLocalDate(userId, localDate),
  ]);

  return {
    focusedSec,
    unlockSec: DIARY_UNLOCK_SEC,
    unlocked: focusedSec >= DIARY_UNLOCK_SEC,
    entry: entry ? { content: entry.content } : null,
  };
}
