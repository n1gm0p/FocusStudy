import { addPetExperience } from "@/features/pet/repository";
import { prisma } from "@/lib/prisma";

import { MAX_PLANNED_SEC, type FocusSessionInput } from "./schema";

/** Incomplete DB sessions older than this are treated as abandoned. */
export const FOCUS_SESSION_STALE_MS = 12 * 60 * 60 * 1000;

type FocusDb = Pick<typeof prisma, "focusSession">;

async function writeFocusSession(
  db: FocusDb,
  userId: string,
  input: FocusSessionInput,
  completed: boolean,
) {
  const { clientId, roomId, startedAt: startedAtIso, ...fields } = input;
  const resolvedRoomId = roomId ?? null;
  const startedAt = new Date(startedAtIso);
  const completedAt = completed
    ? new Date(startedAt.getTime() + input.elapsedSec * 1000)
    : null;

  if (resolvedRoomId) {
    const open = await db.focusSession.findFirst({
      where: {
        userId,
        roomId: resolvedRoomId,
        mode: "FOCUS",
        completedAt: null,
      },
      orderBy: { startedAt: "desc" },
      select: { id: true },
    });

    if (open) {
      const elapsedSec = Math.max(input.elapsedSec, 1);

      return db.focusSession.update({
        where: { id: open.id },
        data: {
          elapsedSec,
          plannedSec: completed ? input.plannedSec : elapsedSec,
          taskName: input.taskName ?? null,
          clientId,
          startedAt,
          completedAt,
        },
      });
    }
  }

  return db.focusSession.create({
    data: {
      ...fields,
      userId,
      roomId: resolvedRoomId,
      clientId,
      startedAt,
      completedAt,
    },
  });
}

export async function createFocusSession(
  userId: string,
  input: FocusSessionInput,
  completed: boolean,
) {
  return writeFocusSession(prisma, userId, input, completed);
}

/**
 * Persist the session and award XP in one transaction (M4).
 * Path-step auto-complete stays outside — it is idempotent.
 */
export async function recordFocusSessionWithXp(
  userId: string,
  input: FocusSessionInput,
  completed: boolean,
  xp: number,
) {
  return prisma.$transaction(async (tx) => {
    const session = await writeFocusSession(tx, userId, input, completed);
    await addPetExperience(userId, xp, tx);
    return session;
  });
}

/** Already-synced offline row — used to skip a second insert and a second XP award. */
export function findFocusSessionByClientId(userId: string, clientId: string) {
  return prisma.focusSession.findFirst({
    where: { userId, clientId },
    select: { id: true, completedAt: true },
  });
}

export function getLatestCompletedFocusSession(userId: string) {
  return prisma.focusSession.findFirst({
    where: { userId, mode: "FOCUS", completedAt: { not: null } },
    orderBy: { completedAt: "desc" },
    select: {
      id: true,
      elapsedSec: true,
      plannedSec: true,
      taskName: true,
      completedAt: true,
    },
  });
}

export function listFocusSessions(userId: string, take = 5) {
  return prisma.focusSession.findMany({
    where: { userId },
    orderBy: { startedAt: "desc" },
    take,
  });
}

/** Completed FOCUS start times — interrupted rows must not extend a streak. */
export function listCompletedFocusStartTimes(userId: string, since: Date) {
  return prisma.focusSession.findMany({
    where: {
      userId,
      mode: "FOCUS",
      completedAt: { not: null },
      startedAt: { gte: since },
    },
    select: { startedAt: true },
    orderBy: { startedAt: "desc" },
  });
}

/** Start times only — enough to derive which days the user showed up on. */
export function listFocusStartTimes(userId: string, since: Date) {
  return listCompletedFocusStartTimes(userId, since);
}

export async function getFocusStats(userId: string, since: Date) {
  const result = await prisma.focusSession.aggregate({
    where: {
      userId,
      mode: "FOCUS",
      completedAt: { not: null },
      startedAt: { gte: since },
    },
    _sum: { elapsedSec: true },
    _count: true,
  });

  return {
    sessions: result._count,
    focusedSec: result._sum.elapsedSec ?? 0,
  };
}

/** Completed FOCUS seconds since `since` (for daily anti-farm cap). */
export async function sumCompletedFocusSecSince(
  userId: string,
  since: Date,
): Promise<number> {
  const result = await prisma.focusSession.aggregate({
    where: {
      userId,
      mode: "FOCUS",
      completedAt: { not: null },
      startedAt: { gte: since },
    },
    _sum: { elapsedSec: true },
  });

  return result._sum.elapsedSec ?? 0;
}

/** Completed FOCUS rows only — enough to derive analytics on the fly. */
export function listCompletedFocusAnalyticsSessions(userId: string) {
  return prisma.focusSession.findMany({
    where: {
      userId,
      mode: "FOCUS",
      completedAt: { not: null },
    },
    select: { startedAt: true, elapsedSec: true },
    orderBy: { startedAt: "asc" },
  });
}

/** Mark the user as focusing until a wall-clock deadline. */
export async function setUserFocusingUntil(
  userId: string,
  until: Date,
): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { focusingUntil: until },
  });
}

/** Clear the public "focusing now" signal. */
export async function clearUserFocusing(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { focusingUntil: null },
  });
}

/**
 * Close abandoned incomplete FocusSession rows and clear a stale
 * `focusingUntil` presence flag (expired, absurd remaining, or after
 * closing 12h+ open sessions).
 */
export async function reconcileFocusingPresence(
  userId: string,
  now: Date = new Date(),
): Promise<void> {
  const staleBefore = new Date(now.getTime() - FOCUS_SESSION_STALE_MS);

  const closed = await prisma.focusSession.updateMany({
    where: {
      userId,
      completedAt: null,
      startedAt: { lt: staleBefore },
    },
    data: { completedAt: now },
  });

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { focusingUntil: true },
  });

  if (!user?.focusingUntil) {
    return;
  }

  const untilMs = user.focusingUntil.getTime();
  const nowMs = now.getTime();

  if (untilMs <= nowMs) {
    await clearUserFocusing(userId);
    return;
  }

  // Presence cannot claim more remaining time than one max session.
  if (untilMs - nowMs > MAX_PLANNED_SEC * 1000) {
    await clearUserFocusing(userId);
    return;
  }

  if (closed.count > 0) {
    await clearUserFocusing(userId);
  }
}

/** True when `focusingUntil` is still in the future (after reconcile). */
export async function isUserFocusingNow(
  userId: string,
  now: Date = new Date(),
): Promise<boolean> {
  await reconcileFocusingPresence(userId, now);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { focusingUntil: true },
  });

  return Boolean(user?.focusingUntil && user.focusingUntil.getTime() > now.getTime());
}

/** Which of the given users are focusing right now. */
export async function focusingUserIdsAmong(
  userIds: string[],
  now: Date = new Date(),
): Promise<Set<string>> {
  if (userIds.length === 0) {
    return new Set();
  }

  // Lazy-expire presence for this batch without N+1 writes when clean.
  await prisma.user.updateMany({
    where: {
      id: { in: userIds },
      focusingUntil: { lte: now },
    },
    data: { focusingUntil: null },
  });

  const rows = await prisma.user.findMany({
    where: {
      id: { in: userIds },
      focusingUntil: { gt: now },
    },
    select: { id: true },
  });

  return new Set(rows.map((row) => row.id));
}
