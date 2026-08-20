"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/session";

import {
  markAllNotificationsRead,
  markNotificationRead,
} from "./repository";

export type NotificationActionResult = {
  ok: boolean;
  error?: string;
};

function revalidateNotifications() {
  revalidatePath("/notifications");
}

export async function markNotificationReadAction(
  notificationId: string,
): Promise<NotificationActionResult> {
  const user = await requireUser();

  if (!notificationId || typeof notificationId !== "string") {
    return { ok: false, error: "Invalid notification" };
  }

  await markNotificationRead(notificationId, user.id);
  revalidateNotifications();

  return { ok: true };
}

export async function markAllNotificationsReadAction(): Promise<NotificationActionResult> {
  const user = await requireUser();

  await markAllNotificationsRead(user.id);
  revalidateNotifications();

  return { ok: true };
}
