"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/session";

import { updateUserAvatar, updateUserCustomization } from "./repository";
import { avatarDataUrlSchema, profileCustomizationSchema } from "./schema";

export type UpdateProfileCustomizationResult = {
  ok: boolean;
  error?: string;
};

export async function updateProfileCustomization(
  data: unknown,
): Promise<UpdateProfileCustomizationResult> {
  const user = await requireUser();
  const parsed = profileCustomizationSchema.safeParse(data);

  if (!parsed.success) {
    return { ok: false, error: "Invalid profile settings" };
  }

  const input = parsed.data;

  await updateUserCustomization(user.id, input);

  revalidatePath(`/u/${user.username}`);
  revalidatePath("/dashboard");

  return { ok: true };
}

export async function updateAvatar(
  dataUrl: unknown,
): Promise<UpdateProfileCustomizationResult> {
  const user = await requireUser();
  const parsed = avatarDataUrlSchema.safeParse(dataUrl);

  if (!parsed.success) {
    return { ok: false, error: "Could not save photo" };
  }

  await updateUserAvatar(user.id, parsed.data);

  revalidatePath(`/u/${user.username}`);
  revalidatePath("/dashboard");
  revalidatePath("/match");
  revalidatePath("/search");
  revalidatePath("/rooms", "layout");
  revalidatePath("/channels", "layout");

  return { ok: true };
}
