"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import { usePwa } from "@/components/pwa/pwa-provider";
import { localDb } from "@/lib/local-db";

function subscribeOnline(listener: () => void): () => void {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);

  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

function getOnline(): boolean {
  return navigator.onLine;
}

function getOnlineServer(): boolean {
  return true;
}

/**
 * Quiet network / sync / update status — no toasts, no modals.
 * `session` hides install/update chrome so the timer stays sacred.
 */
export function SyncStatus({
  variant = "full",
}: {
  variant?: "full" | "session";
}) {
  const hydrated = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const online = useSyncExternalStore(
    subscribeOnline,
    getOnline,
    getOnlineServer,
  );
  const { updateAvailable, canInstall, applyUpdate, install } = usePwa();
  const pendingCount = useLiveQuery(
    () => localDb.focusSessions.where("syncedAt").belowOrEqual(0).count(),
    [],
    0,
  );
  const previousPending = useRef(pendingCount);
  const [justSynced, setJustSynced] = useState(false);

  useEffect(() => {
    if (online && previousPending.current > 0 && pendingCount === 0) {
      setJustSynced(true);
    }

    previousPending.current = pendingCount;
  }, [online, pendingCount]);

  useEffect(() => {
    if (!justSynced) {
      return;
    }

    const timer = window.setTimeout(() => setJustSynced(false), 2500);

    return () => window.clearTimeout(timer);
  }, [justSynced]);

  if (!hydrated) {
    return null;
  }

  let label: string | null = null;
  let action: (() => void) | null = null;

  if (variant === "full" && updateAvailable) {
    label = "Update available";
    action = applyUpdate;
  } else if (!online) {
    label = pendingCount > 0 ? "Saved on this device" : "Offline";
  } else if (justSynced) {
    label = "Synced";
  } else if (pendingCount > 0) {
    label = "Saved on this device";
  } else if (variant === "full" && canInstall) {
    label = "Install";
    action = () => {
      void install();
    };
  }

  if (!label) {
    return null;
  }

  if (action) {
    return (
      <button
        type="button"
        aria-live="polite"
        onClick={action}
        className="text-center text-xs text-muted-foreground underline-offset-4 hover:underline"
      >
        {label}
      </button>
    );
  }

  return (
    <p
      aria-live="polite"
      className="text-center text-xs text-muted-foreground"
    >
      {label}
    </p>
  );
}
