import { CalendarDays, Clock, Layers, Timer } from "lucide-react";

import { InsetGroup, InsetRow } from "@/components/ui/inset-group";
import type { FocusAnalytics } from "@/features/focus/analytics";
import { formatFocusDuration } from "@/lib/duration";

function formatBestDay(bestDay: NonNullable<FocusAnalytics["bestDay"]>): string {
  const label = bestDay.date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return `${label} · ${formatFocusDuration(bestDay.focusedSec)}`;
}

export function AnalyticsSummary({ analytics }: { analytics: FocusAnalytics }) {
  const average =
    analytics.averageSessionMin === null
      ? "—"
      : `${analytics.averageSessionMin}m`;

  const bestDay =
    analytics.bestDay === null ? "—" : formatBestDay(analytics.bestDay);

  return (
    <InsetGroup>
      <InsetRow
        icon={<Clock className="size-4" aria-hidden />}
        label="Today"
        value={formatFocusDuration(analytics.todaySec)}
      />
      <InsetRow
        icon={<CalendarDays className="size-4" aria-hidden />}
        label="This week"
        value={formatFocusDuration(analytics.weekSec)}
        showDivider
      />
      <InsetRow
        icon={<Clock className="size-4" aria-hidden />}
        label="Total focus"
        value={formatFocusDuration(analytics.totalSec)}
        showDivider
      />
      <InsetRow
        icon={<Layers className="size-4" aria-hidden />}
        label="Total sessions"
        value={String(analytics.totalSessions)}
        showDivider
      />
      <InsetRow
        icon={<Timer className="size-4" aria-hidden />}
        label="Average session"
        value={average}
        showDivider
      />
      <InsetRow
        icon={<CalendarDays className="size-4" aria-hidden />}
        label="Best day"
        value={bestDay}
        showDivider
      />
    </InsetGroup>
  );
}
