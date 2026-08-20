import { BottomNav } from "@/components/layout/bottom-nav";
import { PartnerFocusListener } from "@/components/layout/partner-focus-listener";
import { SiteHeader } from "@/components/layout/site-header";
import { countUnreadNotifications } from "@/features/notifications/repository";
import { countPendingReports } from "@/features/reports/repository";
import { isAdminEmail } from "@/lib/auth/admin";
import { getSessionUser } from "@/lib/auth/session";

export default async function PublicProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const viewer = await getSessionUser();
  const isAdmin = isAdminEmail(viewer?.email);
  const [unreadCount, pendingReports] = await Promise.all([
    viewer ? countUnreadNotifications(viewer.id) : Promise.resolve(0),
    isAdmin ? countPendingReports() : Promise.resolve(0),
  ]);

  return (
    <div className="flex min-h-full flex-1 flex-col bg-muted/30">
      {viewer ? <PartnerFocusListener /> : null}
      <SiteHeader
        userLabel={viewer?.username ?? null}
        hasUnreadNotifications={unreadCount > 0}
        isAdmin={isAdmin}
        hasPendingReports={pendingReports > 0}
      />
      <div
        className={
          viewer
            ? "mx-auto w-full max-w-4xl flex-1 px-6 pt-10 pb-24"
            : "mx-auto w-full max-w-4xl flex-1 px-6 pt-10 pb-16"
        }
      >
        {children}
      </div>
      {viewer ? <BottomNav username={viewer.username} /> : null}
    </div>
  );
}
