"use server";

import { revalidatePath } from "next/cache";

import { focusSessionXp } from "@/features/pet/progress";
import { findPublicUserByUsername } from "@/features/profile/repository";
import { findRoomById } from "@/features/rooms/repository";
import { notifySquadPartnersStartedFocus } from "@/features/squads/notify-partner-focus";
import { requireUser } from "@/lib/auth/session";

import {
  clearUserFocusing,
  findFocusSessionByClientId,
  isUserFocusingNow,
  recordFocusSessionWithXp,
  setUserFocusingUntil,
  sumCompletedFocusSecSince,
} from "./repository";
import { announceFocusingSchema, focusSessionSchema } from "./schema";
import {
  evaluateSessionTiming,
  MAX_COMPLETED_FOCUS_SEC_PER_UTC_DAY,
  MAX_ELAPSED_SEC_PER_REQUEST,
  startOfUtcDay,
} from "./session-rules";

export type SaveFocusSessionResult = {
  ok: boolean;
  error?: string;
  completed?: boolean;
  xpEarned?: number;
  /** True when this clientId was already accepted — no second XP award. */
  duplicate?: boolean;
};

export async function saveFocusSessionAction(
  input: unknown,
): Promise<SaveFocusSessionResult> {
  const user = await requireUser();
  const parsed = focusSessionSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Invalid focus session" };
  }

  const session = parsed.data;
  const startedAtMs = Date.parse(session.startedAt);

  if (!Number.isFinite(startedAtMs)) {
    return { ok: false, error: "Invalid start time" };
  }

  if (session.elapsedSec > MAX_ELAPSED_SEC_PER_REQUEST) {
    return { ok: false, error: "Session exceeds maximum duration" };
  }

  const timing = evaluateSessionTiming({
    plannedSec: session.plannedSec,
    elapsedSec: session.elapsedSec,
    startedAtMs,
  });

  if (!timing.ok) {
    return { ok: false, error: timing.error };
  }

  const completed = timing.completed;
  const sessionToStore = {
    ...session,
    elapsedSec: timing.elapsedSec,
  };

  if (completed && session.mode === "FOCUS") {
    const todaySec = await sumCompletedFocusSecSince(
      user.id,
      startOfUtcDay(new Date()),
    );

    if (todaySec + timing.creditedSec > MAX_COMPLETED_FOCUS_SEC_PER_UTC_DAY) {
      return { ok: false, error: "Daily focus limit reached" };
    }
  }

  const existing = await findFocusSessionByClientId(user.id, session.clientId);

  if (existing) {
    await clearUserFocusing(user.id);
    revalidatePath(`/u/${user.username}`);

    return {
      ok: true,
      completed: existing.completedAt !== null,
      xpEarned: 0,
      duplicate: true,
    };
  }

  const xpEarned =
    completed && session.mode === "FOCUS"
      ? focusSessionXp(timing.creditedSec)
      : 0;

  try {
    await recordFocusSessionWithXp(user.id, sessionToStore, completed, xpEarned);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      await clearUserFocusing(user.id);
      revalidatePath(`/u/${user.username}`);

      return {
        ok: true,
        completed,
        xpEarned: 0,
        duplicate: true,
      };
    }

    throw error;
  }

  // Completing or abandoning a session always clears focusingUntil.
  // Room membership (RoomParticipant) is removed solely by leaveRoom.
  await clearUserFocusing(user.id);

  revalidatePath("/dashboard");
  revalidatePath(`/u/${user.username}`);

  if (session.roomId) {
    const room = await findRoomById(session.roomId);
    if (room) {
      revalidatePath(`/rooms/${room.slug}`);
    }
    revalidatePath("/rooms");
  }

  return { ok: true, completed, xpEarned };
}

/** Publish that the signed-in user is focusing until now + remainingSec. */
export async function announceFocusing(
  input: unknown,
): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const parsed = announceFocusingSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Invalid focus presence" };
  }

  const until = new Date(Date.now() + parsed.data.remainingSec * 1000);
  await setUserFocusingUntil(user.id, until);
  revalidatePath(`/u/${user.username}`);

  if (parsed.data.started) {
    await notifySquadPartnersStartedFocus(user.id, user.username);
  }

  return { ok: true };
}

/** Clear the public focusing signal (pause, abandon, or finished). */
export async function clearFocusingPresence(): Promise<{ ok: boolean }> {
  const user = await requireUser();
  await clearUserFocusing(user.id);
  revalidatePath(`/u/${user.username}`);
  revalidatePath("/dashboard");

  return { ok: true };
}

/** Quiet poll helper for profile / social lists. */
export async function getUserFocusingStatus(
  username: string,
): Promise<{ ok: true; focusingNow: boolean } | { ok: false }> {
  await requireUser();
  const profile = await findPublicUserByUsername(username.trim().toLowerCase());

  if (!profile) {
    return { ok: false };
  }

  const focusingNow = await isUserFocusingNow(profile.id);

  return { ok: true, focusingNow };
}
