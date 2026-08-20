"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/layout/empty-state";
import {
  closeReport,
  hideReportedContent,
  warnReportedUser,
} from "@/features/reports/actions";
import type { PendingReport } from "@/features/reports/repository";
import { REPORT_REASON_LABELS, type ReportReason } from "@/features/reports/schema";
import { cn } from "@/lib/utils";

function kindLabel(kind: PendingReport["kind"]): string {
  if (kind === "comment") {
    return "Comment";
  }

  if (kind === "profile") {
    return "Profile";
  }

  return "Post";
}

function reasonLabel(reason: string): string {
  if (reason in REPORT_REASON_LABELS) {
    return REPORT_REASON_LABELS[reason as ReportReason];
  }

  return reason;
}

export function HqReports({ reports }: { reports: PendingReport[] }) {
  if (reports.length === 0) {
    return <EmptyState>No pending reports.</EmptyState>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border/60 text-xs text-muted-foreground">
            <th className="py-2 pr-3 font-medium">From</th>
            <th className="py-2 pr-3 font-medium">User</th>
            <th className="py-2 pr-3 font-medium">Reason</th>
            <th className="py-2 pr-3 font-medium">Content</th>
            <th className="py-2 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {reports.map((report) => (
            <ReportRow key={report.id} report={report} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReportRow({ report }: { report: PendingReport }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const flagged = report.reportedWarnings >= 3;

  function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    if (pending) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await action();

      if (!result.ok) {
        setError(result.error ?? "Could not update");
        return;
      }

      router.refresh();
    });
  }

  return (
    <tr className="border-b border-border/40 align-top">
      <td className="py-3 pr-3 text-muted-foreground">
        <Link
          href={`/u/${report.reporterUsername}`}
          className="transition-colors hover:text-foreground"
        >
          @{report.reporterUsername}
        </Link>
      </td>
      <td className={cn("py-3 pr-3", flagged && "text-destructive")}>
        <Link
          href={`/u/${report.reportedUsername}`}
          className="transition-colors hover:text-foreground"
        >
          @{report.reportedUsername}
        </Link>
        {report.reportedWarnings > 0 ? (
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {report.reportedWarnings}{" "}
            {report.reportedWarnings === 1 ? "warning" : "warnings"}
          </span>
        ) : null}
      </td>
      <td className="py-3 pr-3">{reasonLabel(report.reason)}</td>
      <td className="max-w-xs py-3 pr-3">
        <p className="mb-1 text-xs text-muted-foreground">
          {kindLabel(report.kind)}
        </p>
        <p className="line-clamp-3 break-words whitespace-pre-wrap text-muted-foreground">
          {report.content || "—"}
        </p>
        {report.contentHidden ? (
          <p className="mt-1 text-xs text-muted-foreground">Hidden</p>
        ) : null}
        {error ? (
          <p className="mt-1 text-xs text-destructive">{error}</p>
        ) : null}
      </td>
      <td className="py-3">
        <div className="flex flex-wrap gap-1">
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="rounded-full"
            disabled={
              pending || report.contentHidden || report.kind === "profile"
            }
            onClick={() => run(() => hideReportedContent(report.id))}
          >
            Hide
          </Button>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="rounded-full"
            disabled={pending}
            onClick={() => run(() => warnReportedUser(report.id))}
          >
            Warn
          </Button>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="rounded-full"
            disabled={pending}
            onClick={() => run(() => closeReport(report.id, "RESOLVED"))}
          >
            Resolve
          </Button>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="rounded-full"
            disabled={pending}
            onClick={() => run(() => closeReport(report.id, "REJECTED"))}
          >
            Reject
          </Button>
        </div>
      </td>
    </tr>
  );
}
