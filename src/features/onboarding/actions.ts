"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/session";

import { completeOnboardingRecord } from "./repository";
import { onboardingSchema } from "./schema";

export type CompleteOnboardingResult = { ok: boolean; error?: string };

export async function completeOnboarding(
  input: unknown,
): Promise<CompleteOnboardingResult> {
  const user = await requireUser();
  const parsed = onboardingSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Pick a goal and a companion" };
  }

  await completeOnboardingRecord(user.id, parsed.data);

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath(`/u/${user.username}`);
  redirect("/dashboard");
}
