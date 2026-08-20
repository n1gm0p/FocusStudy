"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";

import { readClientTimeZone } from "@/features/focus/read-timezone";
import {
  focusDayIsoInTimeZone,
  zonedDayRange,
} from "@/features/focus/timezone";
import { requireUser } from "@/lib/auth/session";

import {
  createDailyReflection as insertReflection,
  sumCompletedFocusSecInRange,
} from "./repository";
import { createDailyReflectionSchema, DIARY_UNLOCK_SEC } from "./schema";

export type DiaryActionResult = {
  ok: boolean;
  error?: string;
};

export async function createDailyReflection(
  content: string,
): Promise<DiaryActionResult> {
  const user = await requireUser();
  const parsed = createDailyReflectionSchema.safeParse({ content });

  if (!parsed.success) {
    return { ok: false, error: "Invalid reflection" };
  }

  const timeZone = await readClientTimeZone();
  const localDate = focusDayIsoInTimeZone(new Date(), timeZone);
  const { start, end } = zonedDayRange(localDate, timeZone);
  const focusedSec = await sumCompletedFocusSecInRange(user.id, start, end);

  if (focusedSec < DIARY_UNLOCK_SEC) {
    return { ok: false, error: "Not enough focus time today" };
  }

  try {
    await insertReflection({
      userId: user.id,
      localDate,
      content: parsed.data.content,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { ok: false, error: "Already written today" };
    }

    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath(`/u/${user.username}/diary`);

  return { ok: true };
}
