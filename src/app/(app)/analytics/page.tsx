import type { Metadata } from "next";

import { AnalyticsSummary } from "@/components/analytics/analytics-summary";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { getFocusAnalytics } from "@/features/focus/load-analytics";
import { readClientTimeZone } from "@/features/focus/read-timezone";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Analytics · Focus Space" };

export default async function AnalyticsPage() {
  const user = await requireUser();
  const timeZone = await readClientTimeZone();
  const analytics = await getFocusAnalytics(user.id, new Date(), timeZone);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8">
      <div className="flex flex-col gap-3">
        <BackLink href="/dashboard">Home</BackLink>
        <PageHeader
          title="Analytics"
          subtitle="Completed focus sessions only. Nothing more."
        />
      </div>

      <AnalyticsSummary analytics={analytics} />
    </div>
  );
}
