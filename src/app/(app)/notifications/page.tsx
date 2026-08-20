import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { MarkAllReadButton } from "@/components/notifications/mark-all-read-button";
import { NotificationsList } from "@/components/notifications/notifications-list";
import { getNotificationsPage } from "@/features/notifications/load";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Notifications · Focus Space" };

export default async function NotificationsPage() {
  const user = await requireUser();
  const { items, unreadCount } = await getNotificationsPage(user.id);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8">
      <PageHeader
        title="Notifications"
        subtitle="Only requests that need a reply."
        action={<MarkAllReadButton disabled={unreadCount === 0} />}
      />

      <NotificationsList items={items} />
    </div>
  );
}
