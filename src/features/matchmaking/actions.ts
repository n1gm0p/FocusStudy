"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";

import { readClientTimeZone } from "@/features/focus/read-timezone";
import { createMatchedDuo, findMembershipForUser } from "@/features/squads/repository";
import { verifySquadEligibility } from "@/features/squads/eligibility";
import { SQUAD_ELIGIBILITY_ERROR } from "@/features/squads/schema";
import { requireUser } from "@/lib/auth/session";
import { signalUser } from "@/lib/realtime/signal-user";

import {
  createSwipe,
  findMatchProfile,
  findSwipe,
  upsertMatchProfile,
  userExists,
} from "./repository";
import {
  MATCHED_SQUAD_NAME,
  processSwipeSchema,
  updateMatchProfileSchema,
} from "./schema";

export type SwipeActionResult = {
  ok: boolean;
  error?: string;
  matched?: boolean;
  squadId?: string;
  slug?: string;
};

async function requireEligible(userId: string): Promise<SwipeActionResult | null> {
  try {
    await verifySquadEligibility(userId);
    return null;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === SQUAD_ELIGIBILITY_ERROR
    ) {
      return { ok: false, error: error.message };
    }

    throw error;
  }
}

export type UpdateMatchProfileResult = {
  ok: boolean;
  error?: string;
};

export async function updateMatchProfile(
  data: unknown,
): Promise<UpdateMatchProfileResult> {
  const user = await requireUser();
  const parsed = updateMatchProfileSchema.safeParse(data);

  if (!parsed.success) {
    return { ok: false, error: "Invalid match profile" };
  }

  const gated = await requireEligible(user.id);

  if (gated) {
    return { ok: false, error: gated.error };
  }

  await upsertMatchProfile(user.id, parsed.data, await readClientTimeZone());
  revalidatePath("/match");

  return { ok: true };
}

export async function processSwipe(
  targetId: string,
  isLike: boolean,
): Promise<SwipeActionResult> {
  const user = await requireUser();
  const parsed = processSwipeSchema.safeParse({ targetId, isLike });

  if (!parsed.success) {
    return { ok: false, error: "Invalid swipe" };
  }

  if (parsed.data.targetId === user.id) {
    return { ok: false, error: "Invalid swipe" };
  }

  const gated = await requireEligible(user.id);

  if (gated) {
    return gated;
  }

  const profile = await findMatchProfile(user.id);

  if (!profile?.isSetupComplete) {
    return { ok: false, error: "Finish your match profile first" };
  }

  const target = await userExists(parsed.data.targetId);

  if (!target) {
    return { ok: false, error: "Person not found" };
  }

  try {
    await createSwipe({
      swiperId: user.id,
      targetId: parsed.data.targetId,
      isLike: parsed.data.isLike,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { ok: false, error: "Already swiped" };
    }

    throw error;
  }

  if (!parsed.data.isLike) {
    revalidatePath("/match");
    return { ok: true, matched: false };
  }

  const mutual = await findSwipe(parsed.data.targetId, user.id);

  if (!mutual?.isLike) {
    revalidatePath("/match");
    return { ok: true, matched: false };
  }

  const duo = await createMatchedDuo({
    name: MATCHED_SQUAD_NAME,
    createdById: user.id,
    partnerId: parsed.data.targetId,
  });

  if (!duo.ok) {
    const existing = await findMembershipForUser(user.id);
    revalidatePath("/match");

    if (existing) {
      redirect(`/rooms/${existing.room.slug}`);
    }

    return { ok: true, matched: false };
  }

  await signalUser(parsed.data.targetId, "match:success", {
    squadId: duo.room.id,
    slug: duo.room.slug,
  });

  revalidatePath("/match");
  revalidatePath("/rooms");
  revalidatePath(`/rooms/${duo.room.slug}`);
  redirect(`/rooms/${duo.room.slug}`);
}
