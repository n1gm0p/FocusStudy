"use server";

import { revalidatePath } from "next/cache";

import {
  createNotification,
  deleteNotifications,
  markNotificationReadByActor,
} from "@/features/notifications/repository";
import { findPublicUserByUsername } from "@/features/profile/repository";
import { requireUser } from "@/lib/auth/session";
import { signalUser } from "@/lib/realtime/signal-user";

import {
  acceptFriendship,
  createFollow,
  createFriendshipRequest,
  deleteFollow,
  findFriendshipBetween,
  isFollowing,
  rejectFriendship,
} from "./repository";
import { socialUsernameSchema } from "./schema";

export type SocialActionResult = {
  ok: boolean;
  error?: string;
};

function revalidateSocial(viewerUsername: string, targetUsername: string) {
  revalidatePath(`/u/${targetUsername}`);
  revalidatePath(`/u/${viewerUsername}`);
  revalidatePath("/notifications");
}

async function resolveTarget(rawUsername: string) {
  const parsed = socialUsernameSchema.safeParse(rawUsername);

  if (!parsed.success) {
    return { error: "Invalid username" as const };
  }

  const target = await findPublicUserByUsername(parsed.data);

  if (!target) {
    return { error: "User not found" as const };
  }

  return { target };
}

export async function followUserAction(
  username: string,
): Promise<SocialActionResult> {
  const viewer = await requireUser();
  const resolved = await resolveTarget(username);

  if ("error" in resolved) {
    return { ok: false, error: resolved.error };
  }

  const { target } = resolved;

  if (target.id === viewer.id) {
    return { ok: false, error: "You cannot follow yourself" };
  }

  if (await isFollowing(viewer.id, target.id)) {
    return { ok: true };
  }

  await createFollow(viewer.id, target.id);
  await createNotification({
    recipientId: target.id,
    actorId: viewer.id,
    type: "NEW_FOLLOWER",
  });
  revalidateSocial(viewer.username, target.username);

  return { ok: true };
}

export async function unfollowUserAction(
  username: string,
): Promise<SocialActionResult> {
  const viewer = await requireUser();
  const resolved = await resolveTarget(username);

  if ("error" in resolved) {
    return { ok: false, error: resolved.error };
  }

  const { target } = resolved;

  if (target.id === viewer.id) {
    return { ok: false, error: "You cannot unfollow yourself" };
  }

  await deleteFollow(viewer.id, target.id);
  revalidateSocial(viewer.username, target.username);

  return { ok: true };
}

export async function sendFriendRequestAction(
  username: string,
): Promise<SocialActionResult> {
  const viewer = await requireUser();
  const resolved = await resolveTarget(username);

  if ("error" in resolved) {
    return { ok: false, error: resolved.error };
  }

  const { target } = resolved;

  if (target.id === viewer.id) {
    return { ok: false, error: "You cannot friend yourself" };
  }

  const existing = await findFriendshipBetween(viewer.id, target.id);

  if (existing) {
    return { ok: false, error: "Friendship already exists" };
  }

  await createFriendshipRequest(viewer.id, target.id);
  await createNotification({
    recipientId: target.id,
    actorId: viewer.id,
    type: "FRIEND_REQUEST",
  });
  revalidateSocial(viewer.username, target.username);
  await signalUser(target.id, "notification:new");
  await signalUser(target.id, "friend_request:updated");

  return { ok: true };
}

export async function acceptFriendRequestAction(
  username: string,
): Promise<SocialActionResult> {
  const viewer = await requireUser();
  const resolved = await resolveTarget(username);

  if ("error" in resolved) {
    return { ok: false, error: resolved.error };
  }

  const { target } = resolved;
  const existing = await findFriendshipBetween(viewer.id, target.id);

  if (
    !existing ||
    existing.status !== "PENDING" ||
    existing.user2Id !== viewer.id ||
    existing.user1Id !== target.id
  ) {
    return { ok: false, error: "No pending request to accept" };
  }

  const accepted = await acceptFriendship(existing.id, viewer.id);

  if (!accepted) {
    return { ok: false, error: "No pending request to accept" };
  }

  await markNotificationReadByActor({
    recipientId: viewer.id,
    actorId: target.id,
    type: "FRIEND_REQUEST",
  });
  await createNotification({
    recipientId: target.id,
    actorId: viewer.id,
    type: "FRIEND_ACCEPTED",
  });
  revalidateSocial(viewer.username, target.username);
  await signalUser(target.id, "notification:new");
  await signalUser(target.id, "friend_request:updated");

  return { ok: true };
}

export async function rejectFriendRequestAction(
  username: string,
): Promise<SocialActionResult> {
  const viewer = await requireUser();
  const resolved = await resolveTarget(username);

  if ("error" in resolved) {
    return { ok: false, error: resolved.error };
  }

  const { target } = resolved;
  const existing = await findFriendshipBetween(viewer.id, target.id);

  if (
    !existing ||
    existing.status !== "PENDING" ||
    existing.user2Id !== viewer.id ||
    existing.user1Id !== target.id
  ) {
    return { ok: false, error: "No pending request to reject" };
  }

  const rejected = await rejectFriendship(existing.id, viewer.id);

  if (!rejected) {
    return { ok: false, error: "No pending request to reject" };
  }

  await deleteNotifications({
    recipientId: viewer.id,
    actorId: target.id,
    type: "FRIEND_REQUEST",
  });
  revalidateSocial(viewer.username, target.username);
  await signalUser(target.id, "friend_request:updated");

  return { ok: true };
}
