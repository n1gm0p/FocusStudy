import { redirect } from "next/navigation";

import { BottomNav } from "@/components/layout/bottom-nav";
import { PartnerFocusListener } from "@/components/layout/partner-focus-listener";
import { SiteHeader } from "@/components/layout/site-header";
import { isOnboardingComplete } from "@/features/onboarding/repository";
import { countUnreadNotifications } from "@/features/notifications/repository";
import { countPendingReports } from "@/features/reports/repository";
import { isAdminEmail } from "@/lib/auth/admin";
import { requireUser } from "@/lib/auth/session";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  if (!(await isOnboardingComplete(user.id))) {
    redirect("/onboarding");
  }

  const isAdmin = isAdminEmail(user.email);
  const [unreadCount, pendingReports] = await Promise.all([
    countUnreadNotifications(user.id),
    isAdmin ? countPendingReports() : Promise.resolve(0),
  ]);

  return (
    <div className="flex min-h-full flex-1 flex-col bg-muted/30">
      <PartnerFocusListener />
      <SiteHeader
        userLabel={user.username}
        hasUnreadNotifications={unreadCount > 0}
        isAdmin={isAdmin}
        hasPendingReports={pendingReports > 0}
      />
      <div className="mx-auto w-full max-w-4xl flex-1 px-6 pt-10 pb-24">
        {children}
      </div>
      <BottomNav username={user.username} />
    </div>
  );
}
