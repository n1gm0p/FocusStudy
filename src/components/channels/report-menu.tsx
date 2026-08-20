"use client";

import { Flag, MoreHorizontal } from "lucide-react";
import { Dialog, DropdownMenu } from "radix-ui";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { createReport } from "@/features/reports/actions";
import {
  CONTENT_REPORT_REASONS,
  PROFILE_REPORT_REASONS,
  REPORT_REASON_LABELS,
  type ReportReason,
  type ReportTargetType,
} from "@/features/reports/schema";
import { cn } from "@/lib/utils";

export function ReportMenu({
  type,
  id,
}: {
  type: ReportTargetType;
  id: string;
}) {
  const reasons =
    type === "user" || type === "channel"
      ? PROFILE_REPORT_REASONS
      : CONTENT_REPORT_REASONS;
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function reset() {
    setReason(null);
    setError(null);
  }

  function submit() {
    if (!reason || pending) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await createReport({ type, id, reason });

      if (!result.ok) {
        setError(result.error ?? "Could not report");
        return;
      }

      setDialogOpen(false);
      reset();
    });
  }

  return (
    <Dialog.Root
      open={dialogOpen}
      onOpenChange={(open) => {
        setDialogOpen(open);
        if (!open) {
          reset();
        }
      }}
    >
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label="More"
            className="-mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <MoreHorizontal className="size-3.5" strokeWidth={1.75} />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={6}
            className="z-50 min-w-36 rounded-2xl bg-background p-1 ring-1 ring-border/60"
          >
            <DropdownMenu.Item
              className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm outline-none select-none hover:bg-muted focus:bg-muted"
              onSelect={(event) => {
                event.preventDefault();
                setDialogOpen(true);
              }}
            >
              <Flag className="size-3.5" strokeWidth={1.75} />
              Report
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/10" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(100%-2rem,22rem)] -translate-x-1/2 -translate-y-1/2 rounded-[1.5rem] bg-background p-6 ring-1 ring-border/50">
          <Dialog.Title className="font-heading text-lg font-medium tracking-tight">
            Report
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            Why are you reporting this?
          </Dialog.Description>

          <fieldset className="mt-5 flex flex-col gap-1">
            <legend className="sr-only">Reason</legend>
            {reasons.map((value) => (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition-colors",
                  reason === value ? "bg-muted" : "hover:bg-muted/50",
                )}
              >
                <input
                  type="radio"
                  name={`report-reason-${id}`}
                  value={value}
                  checked={reason === value}
                  onChange={() => setReason(value)}
                  className="size-3.5 accent-foreground"
                />
                {REPORT_REASON_LABELS[value]}
              </label>
            ))}
          </fieldset>

          {error ? (
            <p className="mt-3 text-sm text-destructive">{error}</p>
          ) : null}

          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button type="button" variant="ghost" size="sm" className="rounded-full">
                Cancel
              </Button>
            </Dialog.Close>
            <Button
              type="button"
              size="sm"
              className="rounded-full px-4"
              disabled={!reason || pending}
              onClick={submit}
            >
              {pending ? "Sending…" : "Submit"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
