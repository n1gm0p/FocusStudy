import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { PartnerFocusListener } from "@/components/layout/partner-focus-listener";
import { SiteHeader } from "@/components/layout/site-header";
import { isOnboardingComplete } from "@/features/onboarding/repository";
import { countUnreadNotifications } from "@/features/notifications/repository";
import { countPendingReports } from "@/features/reports/repository";
import { auth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/auth/admin";

export const metadata: Metadata = {
  title: "HQ · Focus Space",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user || !isAdminEmail(session.user.email)) {
    notFound();
  }

  if (!(await isOnboardingComplete(session.user.id))) {
    redirect("/onboarding");
  }

  const [unreadCount, pendingReports] = await Promise.all([
    countUnreadNotifications(session.user.id),
    countPendingReports(),
  ]);

  return (
    <div className="flex min-h-full flex-1 flex-col bg-muted/30">
      <PartnerFocusListener />
      <SiteHeader
        userLabel={session.user.username}
        hasUnreadNotifications={unreadCount > 0}
        isAdmin
        hasPendingReports={pendingReports > 0}
      />
      <div className="mx-auto w-full max-w-4xl flex-1 px-6 pt-10 pb-16">
        {children}
      </div>
    </div>
  );
}
