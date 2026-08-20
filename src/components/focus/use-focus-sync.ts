"use client";

import { useEffect } from "react";

import { flushPendingFocusSessions } from "@/features/focus/sync";

/** Drain the offline queue on mount and whenever the network returns. */
export function useFocusSync(): void {
  useEffect(() => {
    const flush = () => {
      if (!navigator.onLine) {
        return;
      }

      void flushPendingFocusSessions();
    };

    flush();
    window.addEventListener("online", flush);

    return () => window.removeEventListener("online", flush);
  }, []);
}
