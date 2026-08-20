import { redirect } from "next/navigation";

import { PartnerFocusListener } from "@/components/layout/partner-focus-listener";
import { isOnboardingComplete } from "@/features/onboarding/repository";
import { requireUser } from "@/lib/auth/session";

/** The focus flow runs without header or navigation — nothing to look at but the session. */
export default async function FocusLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  if (!(await isOnboardingComplete(user.id))) {
    redirect("/onboarding");
  }

  return (
    <main className="flex min-h-full flex-1 flex-col bg-muted/30">
      <PartnerFocusListener />
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-12">
        {children}
      </div>
    </main>
  );
}
