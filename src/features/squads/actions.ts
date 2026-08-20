"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";

import { getFocusOverview } from "@/features/focus/overview";
import { readClientTimeZone } from "@/features/focus/read-timezone";
import { focusDayIsoInTimeZone } from "@/features/focus/timezone";
import { upsertOathNotification } from "@/features/notifications/repository";
import { requireUser } from "@/lib/auth/session";
import {
  signalRoomNewMessage,
  signalSquadInvalidate,
  signalUser,
} from "@/lib/realtime/signal-user";

import { verifySquadEligibility } from "./eligibility";
import {
  loadSquadMessages,
  toSquadMessageView,
  type SquadMessageView,
} from "./get-dojo";
import { decideSquadOath } from "./health";
import {
  allocateSquadSlug,
  createSquadMessage,
  createSquadWithOwner,
  dissolveSquadRoom,
  findMembership,
  findSquadMessageInRoom,
  findSquadOathSnapshot,
  findSquadRoom,
  freezeSquadRoom,
  forgiveSquadRoom,
  joinSquadIfOpen,
  leaveSquadMembership,
} from "./repository";
import {
  createSquadSchema,
  isSquadFrozen,
  joinSquadSchema,
  leaveSquadSchema,
  sendSquadMessageSchema,
  SQUAD_ELIGIBILITY_ERROR,
} from "./schema";

export type SquadActionResult = {
  ok: boolean;
  error?: string;
  slug?: string;
};

async function pushOathNotice(input: {
  recipientId: string;
  actorId: string;
  type:
    | "SQUAD_FROZEN_SLACKER"
    | "SQUAD_FROZEN_JUDGE"
    | "SQUAD_FORGIVEN"
    | "SQUAD_DISSOLVED"
    | "SQUAD_DISBANDED";
}): Promise<void> {
  await upsertOathNotification(input);
  await signalUser(input.recipientId, "notification:new");
}

async function requireEligible(
  userId: string,
): Promise<SquadActionResult | null> {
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

export async function createSquad(
  name: string,
  capacity: number,
): Promise<SquadActionResult> {
  const user = await requireUser();
  const parsed = createSquadSchema.safeParse({ name, capacity });

  if (!parsed.success) {
    return { ok: false, error: "Invalid squad details" };
  }

  const gated = await requireEligible(user.id);

  if (gated) {
    return gated;
  }

  const slug = await allocateSquadSlug(parsed.data.name);

  try {
    const result = await createSquadWithOwner({
      slug,
      name: parsed.data.name,
      capacity: parsed.data.capacity,
      createdById: user.id,
    });

    if (!result.ok) {
      return { ok: false, error: "You already belong to a Squad" };
    }

    revalidatePath("/rooms");
    revalidatePath(`/rooms/${result.room.slug}`);

    return { ok: true, slug: result.room.slug };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { ok: false, error: "You already belong to a Squad" };
    }

    throw error;
  }
}

export async function joinSquad(roomId: string): Promise<SquadActionResult> {
  const user = await requireUser();
  const parsed = joinSquadSchema.safeParse({ roomId });

  if (!parsed.success) {
    return { ok: false, error: "Invalid squad" };
  }

  const gated = await requireEligible(user.id);

  if (gated) {
    return gated;
  }

  const result = await joinSquadIfOpen({
    roomId: parsed.data.roomId,
    userId: user.id,
  });

  if (!result.ok) {
    if (result.error === "full") {
      return { ok: false, error: "This Squad is full" };
    }

    if (result.error === "already-member") {
      return { ok: false, error: "You already belong to a Squad" };
    }

    return { ok: false, error: "Squad not found" };
  }

  revalidatePath("/rooms");
  revalidatePath(`/rooms/${result.room.slug}`);

  return { ok: true, slug: result.room.slug };
}

export async function leaveSquad(roomId: string): Promise<SquadActionResult> {
  const user = await requireUser();
  const parsed = leaveSquadSchema.safeParse({ roomId });

  if (!parsed.success) {
    return { ok: false, error: "Invalid squad" };
  }

  const result = await leaveSquadMembership(user.id, parsed.data.roomId);

  if (!result.ok) {
    if (result.error === "not-member") {
      redirect("/match");
    }

    return { ok: false, error: "Squad not found" };
  }

  await Promise.all(
    result.partnerIds.map(async (partnerId) => {
      await pushOathNotice({
        recipientId: partnerId,
        actorId: user.id,
        type: "SQUAD_DISBANDED",
      });
      await signalUser(partnerId, "squad:disbanded");
    }),
  );

  await signalSquadInvalidate(parsed.data.roomId);

  revalidatePath("/rooms");
  revalidatePath("/match");
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
  revalidatePath(`/rooms/${result.slug}`);
  redirect("/match");
}

export type SendSquadMessageResult =
  | { ok: true; message: SquadMessageView }
  | { ok: false; error?: string };

export async function sendSquadMessage(
  roomId: string,
  content: string,
  replyToId?: string | null,
): Promise<SendSquadMessageResult> {
  const user = await requireUser();
  const parsed = sendSquadMessageSchema.safeParse({
    roomId,
    content,
    ...(replyToId ? { replyToId } : {}),
  });

  if (!parsed.success) {
    return { ok: false, error: "Invalid message" };
  }

  const room = await findSquadRoom(parsed.data.roomId);

  if (!room || !room.isSquad) {
    return { ok: false, error: "Squad not found" };
  }

  const membership = await findMembership(user.id, room.id);

  if (!membership) {
    return { ok: false, error: "Not a member of this Squad" };
  }

  if (parsed.data.replyToId) {
    const parent = await findSquadMessageInRoom(
      parsed.data.replyToId,
      room.id,
    );

    if (!parent) {
      return { ok: false, error: "Message not found" };
    }
  }

  const created = await createSquadMessage({
    roomId: room.id,
    senderId: user.id,
    content: parsed.data.content,
    replyToId: parsed.data.replyToId,
  });
  const message = toSquadMessageView(created);
  void signalRoomNewMessage(room.id, message);
  revalidatePath(`/rooms/${room.slug}`);

  return { ok: true, message };
}

export type SquadChatResult =
  | { ok: true; messages: SquadMessageView[] }
  | { ok: false };

export async function getSquadChatMessages(
  roomId: string,
): Promise<SquadChatResult> {
  const user = await requireUser();
  const parsed = joinSquadSchema.safeParse({ roomId });

  if (!parsed.success) {
    return { ok: false };
  }

  const membership = await findMembership(user.id, parsed.data.roomId);

  if (!membership) {
    return { ok: false };
  }

  return { ok: true, messages: await loadSquadMessages(parsed.data.roomId) };
}

export type SquadHealth =
  | { status: "ACTIVE"; roomId: string }
  | { status: "FROZEN"; roomId: string; slackerId: string | null };

export async function evaluateSquadHealth(
  roomId: string,
): Promise<SquadHealth | null> {
  const user = await requireUser();
  const parsed = joinSquadSchema.safeParse({ roomId });

  if (!parsed.success) {
    return null;
  }

  const membership = await findMembership(user.id, parsed.data.roomId);

  if (!membership) {
    return null;
  }

  const room = await findSquadOathSnapshot(parsed.data.roomId);

  if (!room?.isSquad) {
    return null;
  }

  if (isSquadFrozen(room.squadStatus)) {
    return {
      status: "FROZEN",
      roomId: room.id,
      slackerId: room.slackerId,
    };
  }

  const timeZone = await readClientTimeZone();
  const now = new Date();
  const members = await Promise.all(
    room.memberships.map(async (row) => ({
      userId: row.userId,
      streakDays: (await getFocusOverview(row.userId, now, timeZone))
        .streakDays,
    })),
  );

  const decision = decideSquadOath({
    squadStatus: room.squadStatus,
    lastGraceDate: room.lastGraceDate,
    todayIso: focusDayIsoInTimeZone(now, timeZone),
    members,
  });

  if (decision.kind !== "breach") {
    return { status: "ACTIVE", roomId: room.id };
  }

  await freezeSquadRoom(room.id, decision.slackerId);

  await Promise.all(
    room.memberships.map((row) =>
      pushOathNotice({
        recipientId: row.userId,
        actorId: decision.slackerId,
        type:
          row.userId === decision.slackerId
            ? "SQUAD_FROZEN_SLACKER"
            : "SQUAD_FROZEN_JUDGE",
      }),
    ),
  );

  void signalSquadInvalidate(room.id);
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
  revalidatePath(`/rooms/${room.slug}`);

  return {
    status: "FROZEN",
    roomId: room.id,
    slackerId: decision.slackerId,
  };
}

export async function forgivePartner(
  roomId: string,
): Promise<SquadActionResult> {
  const user = await requireUser();
  const parsed = joinSquadSchema.safeParse({ roomId });

  if (!parsed.success) {
    return { ok: false, error: "Invalid squad" };
  }

  const membership = await findMembership(user.id, parsed.data.roomId);

  if (!membership) {
    return { ok: false, error: "Not a member of this Squad" };
  }

  const room = await findSquadOathSnapshot(parsed.data.roomId);

  if (!room?.isSquad) {
    return { ok: false, error: "Squad not found" };
  }

  if (!isSquadFrozen(room.squadStatus)) {
    return { ok: true };
  }

  if (room.slackerId === user.id) {
    return { ok: false, error: "Waiting for your partner's judgment" };
  }

  const timeZone = await readClientTimeZone();
  const lastGraceDate = focusDayIsoInTimeZone(new Date(), timeZone);
  const slackerId = room.slackerId;
  await forgiveSquadRoom(room.id, lastGraceDate);

  if (slackerId) {
    await pushOathNotice({
      recipientId: slackerId,
      actorId: user.id,
      type: "SQUAD_FORGIVEN",
    });
  }

  void signalSquadInvalidate(room.id);
  revalidatePath("/dashboard");
  revalidatePath("/match");
  revalidatePath("/notifications");
  revalidatePath(`/rooms/${room.slug}`);

  return { ok: true };
}

export async function dissolveSquad(
  roomId: string,
): Promise<SquadActionResult> {
  const user = await requireUser();
  const parsed = joinSquadSchema.safeParse({ roomId });

  if (!parsed.success) {
    return { ok: false, error: "Invalid squad" };
  }

  const membership = await findMembership(user.id, parsed.data.roomId);

  if (!membership) {
    redirect("/match");
  }

  const room = await findSquadOathSnapshot(parsed.data.roomId);

  if (!room?.isSquad) {
    return { ok: false, error: "Squad not found" };
  }

  if (!isSquadFrozen(room.squadStatus)) {
    return { ok: false, error: "The Squad is not frozen" };
  }

  if (room.slackerId === user.id) {
    return { ok: false, error: "Waiting for your partner's judgment" };
  }

  const slackerId = room.slackerId;

  if (slackerId) {
    await pushOathNotice({
      recipientId: slackerId,
      actorId: user.id,
      type: "SQUAD_DISSOLVED",
    });
  }

  await signalSquadInvalidate(room.id);
  const result = await dissolveSquadRoom(room.id);

  if (!result.ok) {
    return { ok: false, error: "Squad not found" };
  }

  revalidatePath("/dashboard");
  revalidatePath("/rooms");
  revalidatePath("/match");
  revalidatePath("/notifications");
  revalidatePath(`/rooms/${result.slug}`);
  redirect("/match");
}
