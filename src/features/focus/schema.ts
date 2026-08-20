import { z } from "zod";

import { FocusMode } from "@/generated/prisma/enums";

export const MODE_DURATIONS_SEC: Record<FocusMode, number> = {
  FOCUS: 25 * 60,
  SHORT_BREAK: 5 * 60,
  LONG_BREAK: 15 * 60,
};

export const MIN_PLANNED_SEC = 60;
export const MAX_PLANNED_SEC = 4 * 60 * 60;

export const POMODORO_SEC = MODE_DURATIONS_SEC.FOCUS;
export const DEEP_WORK_SEC = 60 * 60;
export const CUSTOM_MIN_MIN = MIN_PLANNED_SEC / 60;
export const CUSTOM_MAX_MIN = MAX_PLANNED_SEC / 60;

export const MAX_TASK_NAME_LENGTH = 80;

export const focusSessionSchema = z
  .object({
    mode: z.enum(FocusMode),
    plannedSec: z.int().min(MIN_PLANNED_SEC).max(MAX_PLANNED_SEC),
    /** May exceed plannedSec — the server clamps. Over 4h is rejected. */
    elapsedSec: z.int().min(1),
    /** Real Dexie start instant (UTC ISO). Never derived as now - elapsed. */
    startedAt: z.iso.datetime(),
    taskName: z
      .string()
      .trim()
      .max(MAX_TASK_NAME_LENGTH)
      .nullable()
      .optional()
      .transform((value) => value || null),
    /** Dexie row id — required so offline → online sync stays idempotent. */
    clientId: z.string().min(1).max(64),
    /** Focus Room body-doubling link; null/omitted for solo sessions. */
    roomId: z.string().min(1).max(64).nullable().optional(),
  });

export type FocusSessionInput = z.infer<typeof focusSessionSchema>;

/**
 * A session the user is currently sitting through. It lives in the browser
 * until it is either finished or given up on, so it is parsed like any other
 * untrusted input.
 */
export const activeFocusSchema = z.object({
  mode: z.enum(FocusMode),
  plannedSec: z.int().min(MIN_PLANNED_SEC).max(MAX_PLANNED_SEC),
  taskName: z.string().max(MAX_TASK_NAME_LENGTH).nullable(),
  startedAt: z.int().positive(),
  /** Stable id shared across tabs — also used as Dexie / server clientId. */
  clientId: z.string().min(1).max(64).optional(),
  /** Wall-clock deadline while running, null while paused. */
  endsAt: z.int().positive().nullable(),
  /** Authoritative only while paused. */
  remainingSec: z.int().min(0).max(MAX_PLANNED_SEC),
  roomId: z.string().min(1).max(64).nullable().optional(),
  /** Lets the timer return to /rooms/[slug] after a room-linked session. */
  roomSlug: z.string().min(1).max(48).nullable().optional(),
  /** Total isolation: black screen, no pause, abort on tab leave. */
  deepSpace: z.boolean().optional().default(false),
  /** Deep Space session was broken by leaving the tab. */
  deepSpaceBroken: z.boolean().optional().default(false),
});

export type ActiveFocus = z.infer<typeof activeFocusSchema> & {
  clientId: string;
};

/** Remaining seconds for the public focusing-until presence signal. */
export const announceFocusingSchema = z.object({
  remainingSec: z.int().min(1).max(MAX_PLANNED_SEC),
  /** True only when a session actually starts — not heartbeat or resume. */
  started: z.boolean().optional(),
});
