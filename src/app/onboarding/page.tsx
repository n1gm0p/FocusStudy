import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { getOnboardingState } from "@/features/onboarding/repository";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Welcome · Focus Space" };

export default async function OnboardingPage() {
  const user = await requireUser();
  const state = await getOnboardingState(user.id);

  if (state.isComplete) {
    redirect("/dashboard");
  }

  const initialStep = state.skipInitiation ? (state.goal ? 5 : 4) : 1;

  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-muted/30 px-6 py-16">
      <OnboardingFlow initialStep={initialStep} initialGoal={state.goal} />
    </main>
  );
}
