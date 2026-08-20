"use client";

import { useEffect, useState } from "react";

import { getUserFocusingStatus } from "@/features/focus/actions";

const POLL_MS = 10_000;

export function FocusingNowBadge({
  username,
  initialFocusingNow,
}: {
  username: string;
  initialFocusingNow: boolean;
}) {
  const [polled, setPolled] = useState<boolean | null>(null);
  const focusingNow = polled ?? initialFocusingNow;

  useEffect(() => {
    let cancelled = false;

    const tick = async () => {
      const result = await getUserFocusingStatus(username);

      if (!cancelled && result.ok) {
        setPolled(result.focusingNow);
      }
    };

    void tick();

    const interval = window.setInterval(() => {
      void tick();
    }, POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [username]);

  if (!focusingNow) {
    return null;
  }

  return (
    <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
      <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
      Focusing now
    </p>
  );
}
