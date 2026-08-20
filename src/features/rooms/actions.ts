"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  setUserFocusingUntil,
  sumCompletedFocusSecSince,
} from "@/features/focus/repository";
import { notifySquadPartnersStartedFocus } from "@/features/squads/notify-partner-focus";
import { findMembership } from "@/features/squads/repository";
import { isSquadFrozen } from "@/features/squads/schema";
import { requireUser } from "@/lib/auth/session";

import {
  closeOpenRoomFocusSessions,
  createIncompleteRoomFocusSession,
  createRoom,
  deleteRoomById,
  findRoomById,
  findRoomBySlug,
  getRoomState as loadRoomState,
  isRoomSlugTaken,
  removeRoomParticipant,
  updateRoomSettings as saveRoomSettings,
  upsertRoomParticipant,
} from "./repository";
import {
  beginRoomFocusSchema,
  createCustomRoomSchema,
  roomIdSchema,
  roomSlugSchema,
  updateRoomSettingsSchema,
} from "./schema";
import {
  FOCUS_POW_SINCE,
  focusMinutesFromSec,
  SECURITY_VIOLATION_POW,
  slugifyRoomName,
  TRUSTED_CREATOR_FOCUS_MINUTES,
} from "./trust";

export type RoomActionResult = {
  ok: boolean;
  error?: string;
};

async function denyIfPrivateSquad(
  userId: string,
  room: { id: string; isSquad: boolean },
): Promise<RoomActionResult | null> {
  if (!room.isSquad) {
    return null;
  }

  const membership = await findMembership(userId, room.id);

  if (!membership) {
    return { ok: false, error: "This room is a private Squad" };
  }

  return null;
}

export async function joinRoom(slug: string): Promise<RoomActionResult> {
  const user = await requireUser();
  const parsed = roomSlugSchema.safeParse(slug);

  if (!parsed.success) {
    return { ok: false, error: "Invalid room" };
  }

  const room = await findRoomBySlug(parsed.data);

  if (!room) {
    return { ok: false, error: "Room not found" };
  }

  const blocked = await denyIfPrivateSquad(user.id, room);

  if (blocked) {
    return blocked;
  }

  const leftSlugs = await upsertRoomParticipant(room.id, user.id);
  revalidatePath("/rooms");
  revalidatePath(`/rooms/${room.slug}`);

  for (const slug of leftSlugs) {
    revalidatePath(`/rooms/${slug}`);
  }

  return { ok: true };
}

/** Explicit leave only — finishing a focus session must not call this. */
export async function leaveRoom(roomId: string): Promise<RoomActionResult> {
  const user = await requireUser();
  const parsed = roomIdSchema.safeParse(roomId);

  if (!parsed.success) {
    return { ok: false, error: "Invalid room" };
  }

  const room = await findRoomById(parsed.data);

  if (!room) {
    return { ok: false, error: "Room not found" };
  }

  await removeRoomParticipant(room.id, user.id);
  revalidatePath("/rooms");
  revalidatePath(`/rooms/${room.slug}`);

  return { ok: true };
}

export async function pingRoomPresence(
  roomId: string,
): Promise<RoomActionResult> {
  const user = await requireUser();
  const parsed = roomIdSchema.safeParse(roomId);

  if (!parsed.success) {
    return { ok: false, error: "Invalid room" };
  }

  const room = await findRoomById(parsed.data);

  if (!room) {
    return { ok: false, error: "Room not found" };
  }

  const blocked = await denyIfPrivateSquad(user.id, room);

  if (blocked) {
    return blocked;
  }

  await upsertRoomParticipant(room.id, user.id);

  return { ok: true };
}

export async function getRoomState(roomId: string) {
  const user = await requireUser();
  const parsed = roomIdSchema.safeParse(roomId);

  if (!parsed.success) {
    return { ok: false as const, error: "Invalid room" };
  }

  const room = await findRoomById(parsed.data);

  if (!room) {
    return { ok: false as const, error: "Room not found" };
  }

  const blocked = await denyIfPrivateSquad(user.id, room);

  if (blocked) {
    return { ok: false as const, error: blocked.error };
  }

  const state = await loadRoomState(parsed.data);

  if (!state) {
    return { ok: false as const, error: "Room not found" };
  }

  return { ok: true as const, state };
}

export async function beginRoomFocusSession(
  input: unknown,
): Promise<RoomActionResult & { sessionId?: string }> {
  const user = await requireUser();
  const parsed = beginRoomFocusSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Invalid focus session" };
  }

  const room = await findRoomById(parsed.data.roomId);

  if (!room) {
    return { ok: false, error: "Room not found" };
  }

  const blocked = await denyIfPrivateSquad(user.id, room);

  if (blocked) {
    return blocked;
  }

  if (room.isSquad && isSquadFrozen(room.squadStatus)) {
    return { ok: false, error: "The Squad is frozen" };
  }

  await upsertRoomParticipant(room.id, user.id);
  await closeOpenRoomFocusSessions(user.id, room.id);

  const session = await createIncompleteRoomFocusSession({
    userId: user.id,
    roomId: room.id,
    plannedSec: parsed.data.plannedSec,
    taskName: parsed.data.taskName ?? null,
  });

  await setUserFocusingUntil(
    user.id,
    new Date(Date.now() + parsed.data.plannedSec * 1000),
  );
  await notifySquadPartnersStartedFocus(user.id, user.username);

  revalidatePath(`/rooms/${room.slug}`);
  revalidatePath(`/u/${user.username}`);

  return { ok: true, sessionId: session.id };
}

async function allocateRoomSlug(name: string): Promise<string> {
  const base = slugifyRoomName(name);

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const suffix = Math.floor(100 + Math.random() * 900).toString();
    const slug = `${base}-${suffix}`.slice(0, 48);

    if (!(await isRoomSlugTaken(slug))) {
      return slug;
    }
  }

  const fallback = `${base}-${Date.now().toString(36)}`.slice(0, 48);

  if (await isRoomSlugTaken(fallback)) {
    throw new Error("Could not allocate a unique room slug");
  }

  return fallback;
}

export async function createCustomRoom(
  input: unknown,
): Promise<RoomActionResult & { slug?: string }> {
  const user = await requireUser();
  const parsed = createCustomRoomSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Invalid room details" };
  }

  // Never trust client-supplied focus hours — recompute PoW from Postgres.
  const totalFocusSec = await sumCompletedFocusSecSince(
    user.id,
    FOCUS_POW_SINCE,
  );
  const userFocusMinutes = focusMinutesFromSec(totalFocusSec);

  if (userFocusMinutes < TRUSTED_CREATOR_FOCUS_MINUTES) {
    throw new Error(SECURITY_VIOLATION_POW);
  }

  const slug = await allocateRoomSlug(parsed.data.name);
  const room = await createRoom({
    slug,
    name: parsed.data.name,
    description: parsed.data.description,
    createdById: user.id,
  });

  const leftSlugs = await upsertRoomParticipant(room.id, user.id);

  revalidatePath("/rooms");
  revalidatePath(`/rooms/${room.slug}`);

  for (const left of leftSlugs) {
    revalidatePath(`/rooms/${left}`);
  }

  return { ok: true, slug: room.slug };
}

export async function updateRoomSettings(
  input: unknown,
): Promise<RoomActionResult> {
  const user = await requireUser();
  const parsed = updateRoomSettingsSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Invalid room settings" };
  }

  const room = await findRoomById(parsed.data.roomId);

  if (!room) {
    return { ok: false, error: "Room not found" };
  }

  if (room.createdById !== user.id) {
    return { ok: false, error: "Only the room admin can change settings" };
  }

  await saveRoomSettings(room.id, {
    showLeaderboard: parsed.data.showLeaderboard,
    defaultFocusSec: parsed.data.defaultFocusSec,
  });

  revalidatePath(`/rooms/${room.slug}`);
  revalidatePath("/rooms");

  return { ok: true };
}

export async function deleteRoom(roomId: string): Promise<void> {
  const user = await requireUser();
  const parsed = roomIdSchema.safeParse(roomId);

  if (!parsed.success) {
    throw new Error("Invalid room");
  }

  const room = await findRoomById(parsed.data);

  if (!room) {
    throw new Error("Room not found");
  }

  if (room.isSquad || room.createdById !== user.id) {
    throw new Error("Unauthorized");
  }

  await deleteRoomById(room.id);
  revalidatePath("/rooms");
  revalidatePath(`/rooms/${room.slug}`);
  redirect("/rooms");
}
