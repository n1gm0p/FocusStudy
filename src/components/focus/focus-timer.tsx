"use client";

import { Pause, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import {
  DeepSpaceOverlay,
  type DeepSpaceActivePartner,
} from "@/components/focus/deep-space-overlay";
import { FocusSummary } from "@/components/focus/focus-summary";
import { SyncStatus } from "@/components/focus/sync-status";
import { useFocusSync } from "@/components/focus/use-focus-sync";
import { PetAvatar } from "@/components/pet/pet-avatar";
import { Button } from "@/components/ui/button";
import {
  breakDeepSpaceFocus,
  clearActiveFocus,
  elapsedSecOf,
  getActiveFocus,
  getNoActiveFocus,
  pauseActiveFocus,
  remainingSecOf,
  resetActiveFocus,
  resumeActiveFocus,
  subscribeActiveFocus,
  writeActiveFocus,
} from "@/features/focus/active-session";
import {
  announceFocusing,
  clearFocusingPresence,
} from "@/features/focus/actions";
import { writeLocalFocusSummary } from "@/features/focus/local-summary";
import type { ActiveFocus } from "@/features/focus/schema";
import {
  persistLocalFocusSession,
  withFocusFinishLock,
} from "@/features/focus/sync";
import type { PetSpecies } from "@/generated/prisma/enums";

const TICK_MS = 250;
const RADIUS = 88;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** Long enough for the stored session to arrive after hydration. */
const SETUP_REDIRECT_DELAY_MS = 100;

/** Survives React Strict Mode remounts so unmount cleanup does not race. */
let focusTimerMountGeneration = 0;

type Status = "idle" | "saving" | "complete";

type PetInfo = {
  name: string;
  species: PetSpecies;
  experience: number;
};

function formatClock(totalSec: number): string {
  const hours = Math.floor(totalSec / 3600);
  const minutes = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const seconds = String(totalSec % 60).padStart(2, "0");

  return hours > 0 ? `${hours}:${minutes}:${seconds}` : `${minutes}:${seconds}`;
}

function roomReturnPath(session: ActiveFocus): string | null {
  return session.roomSlug ? `/rooms/${session.roomSlug}` : null;
}

export function FocusTimer({
  petSpecies,
  pet,
  variant = "page",
  onSettled,
  activePartners,
}: {
  petSpecies: PetSpecies | null;
  pet: PetInfo | null;
  /** Embedded in a room: stay on the page after the session ends. */
  variant?: "page" | "embedded";
  onSettled?: () => void;
  /** Other room/squad members currently focusing (Deep Space presence). */
  activePartners?: DeepSpaceActivePartner[];
}) {
  const router = useRouter();
  const active = useSyncExternalStore(
    subscribeActiveFocus,
    getActiveFocus,
    getNoActiveFocus,
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [status, setStatus] = useState<Status>("idle");
  const [interrupted, setInterrupted] = useState(false);
  const finishing = useRef(false);
  const abandonedRef = useRef(false);
  const autoPausedRef = useRef(false);

  useFocusSync();

  // Re-publish presence after a refresh so profile lists stay accurate.
  useEffect(() => {
    const session = getActiveFocus();

    if (!session || session.endsAt === null || session.mode !== "FOCUS") {
      return;
    }

    const remaining = remainingSecOf(session, Date.now());

    if (remaining > 0) {
      void announceFocusing({ remainingSec: remaining });
    }
  }, []);

  // Clear public "Focusing now" if the timer UI unmounts or the tab closes
  // while a session is still open (browser back, navigation, crash path).
  useEffect(() => {
    focusTimerMountGeneration += 1;
    const mountId = focusTimerMountGeneration;

    const clearPresenceBeacon = () => {
      if (finishing.current) {
        return;
      }

      const session = getActiveFocus();

      if (!session || session.endsAt === null) {
        return;
      }

      try {
        void fetch("/api/focus/clear-presence", {
          method: "POST",
          keepalive: true,
          credentials: "same-origin",
        });
      } catch {
        // Best-effort; reconcile on next dashboard/profile load.
      }
    };

    const onPageHide = () => {
      clearPresenceBeacon();
    };

    window.addEventListener("pagehide", onPageHide);

    return () => {
      window.removeEventListener("pagehide", onPageHide);

      queueMicrotask(() => {
        if (mountId !== focusTimerMountGeneration || finishing.current) {
          return;
        }

        const session = getActiveFocus();

        if (session && session.endsAt !== null) {
          void clearFocusingPresence();
        }
      });
    };
  }, []);

  /** Store the finished session locally first, then push it to the server. */
  const persist = useCallback(
    async (session: ActiveFocus, elapsedSec: number) => {
      if (elapsedSec < 1) {
        return { synced: true, localId: crypto.randomUUID() };
      }

      return persistLocalFocusSession({
        id: session.clientId,
        mode: session.mode,
        plannedSec: session.plannedSec,
        elapsedSec,
        startedAt: session.startedAt,
        taskName: session.taskName,
        roomId: session.roomId ?? null,
      });
    },
    [],
  );

  const finish = useCallback(
    async (session: ActiveFocus) => {
      if (finishing.current) {
        return;
      }

      await withFocusFinishLock(async () => {
        if (finishing.current) {
          return;
        }

        // Another tab may have already completed and cleared this session.
        const current = getActiveFocus();

        if (!current || current.clientId !== session.clientId) {
          return;
        }

        finishing.current = true;
        setStatus("saving");

        const { synced, localId } = await persist(current, current.plannedSec);

        writeLocalFocusSummary({
          localId,
          mode: current.mode,
          taskName: current.taskName,
          plannedSec: current.plannedSec,
          elapsedSec: current.plannedSec,
        });
        clearActiveFocus();
        await clearFocusingPresence();

        if (variant === "embedded") {
          setStatus("idle");
          onSettled?.();
          return;
        }

        const roomPath = roomReturnPath(current);

        if (roomPath) {
          router.replace(roomPath);
          return;
        }

        // Prefer the summary route when the shell can be fetched; otherwise keep
        // the same quiet summary UI on this page so offline still works.
        if (synced || navigator.onLine) {
          router.replace("/focus/summary");
          return;
        }

        setStatus("complete");
      });
    },
    [onSettled, persist, router, variant],
  );

  // Readings are taken from the deadline rather than counted down, so a
  // throttled tab, a refresh or a sleeping machine self-corrects.
  useEffect(() => {
    if (!active || active.endsAt === null || status !== "idle") {
      return;
    }

    const tick = () => {
      const now = Date.now();

      if (remainingSecOf(active, now) <= 0) {
        void finish(active);
        return;
      }

      setNowMs(now);
    };

    const interval = window.setInterval(tick, TICK_MS);
    // First reading is deferred so this effect never writes React state
    // synchronously — the rule React 19 enforces for cascading renders.
    const first = window.setTimeout(tick, 0);
    document.addEventListener("visibilitychange", tick);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(first);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [active, status, finish]);

  const remainingSec = active ? remainingSecOf(active, nowMs) : 0;

  useEffect(() => {
    if (variant === "embedded" || active || status !== "idle") {
      return;
    }

    // Deferred: the stored session is only readable once hydration has run.
    const timer = window.setTimeout(
      () => router.replace("/focus"),
      SETUP_REDIRECT_DELAY_MS,
    );

    return () => window.clearTimeout(timer);
  }, [active, status, router, variant]);

  const apply = (next: ActiveFocus) => {
    writeActiveFocus(next);
    setNowMs(Date.now());
  };

  const pauseSession = useCallback((): boolean => {
    const session = getActiveFocus();

    if (!session || session.endsAt === null || session.deepSpace) {
      return false;
    }

    const now = Date.now();
    writeActiveFocus(pauseActiveFocus(session, now));
    setNowMs(now);
    void clearFocusingPresence();
    return true;
  }, []);

  const abandonSession = useCallback(
    async (after: "leave" | "rupture") => {
      const session = getActiveFocus();

      if (!session || finishing.current) {
        return;
      }

      const now = Date.now();

      if (remainingSecOf(session, now) <= 0 && !session.deepSpaceBroken) {
        void finish(session);
        return;
      }

      finishing.current = true;
      setStatus("saving");

      const elapsedSec = elapsedSecOf(session, now);

      // Freeze the overlay before persist so a refresh cannot resume the run.
      if (after === "rupture") {
        writeActiveFocus(breakDeepSpaceFocus(session, now));
      }

      if (!abandonedRef.current) {
        await persist(session, elapsedSec);
        abandonedRef.current = true;
      }

      const roomPath = roomReturnPath(session);
      await clearFocusingPresence();
      autoPausedRef.current = false;
      setInterrupted(false);

      if (after === "rupture") {
        finishing.current = false;
        setStatus("idle");
        return;
      }

      clearActiveFocus();

      if (variant === "embedded") {
        finishing.current = false;
        setStatus("idle");
        onSettled?.();
        return;
      }

      // Deep Space always returns to the dashboard after an early exit.
      if (session.deepSpace) {
        router.replace("/dashboard");
        return;
      }

      router.replace(roomPath ?? "/dashboard");
    },
    [finish, onSettled, persist, router, variant],
  );

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        if (status !== "idle") {
          return;
        }

        const session = getActiveFocus();

        if (
          !session ||
          session.mode !== "FOCUS" ||
          session.endsAt === null ||
          session.deepSpaceBroken
        ) {
          return;
        }

        if (remainingSecOf(session, Date.now()) <= 0) {
          return;
        }

        if (session.deepSpace) {
          void abandonSession("rupture");
          return;
        }

        if (pauseSession()) {
          autoPausedRef.current = true;
        }

        return;
      }

      if (
        document.visibilityState === "visible" &&
        autoPausedRef.current
      ) {
        autoPausedRef.current = false;
        setInterrupted(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );
    };
  }, [abandonSession, pauseSession, status]);

  const togglePause = () => {
    if (!active) {
      return;
    }

    const now = Date.now();

    if (active.endsAt === null) {
      if (active.deepSpace) {
        return;
      }

      const next = resumeActiveFocus(active, now);
      apply(next);
      setInterrupted(false);
      void announceFocusing({ remainingSec: Math.max(1, next.remainingSec) });
      return;
    }

    if (active.deepSpace) {
      return;
    }

    pauseSession();
  };

  const reset = () => {
    if (active) {
      apply(resetActiveFocus(active, Date.now()));
      setInterrupted(false);
      autoPausedRef.current = false;
      void clearFocusingPresence();
    }
  };

  const endSession = () => {
    void abandonSession("leave");
  };

  if (status === "complete") {
    return <FocusSummary pet={pet} />;
  }

  if (!active) {
    return null;
  }

  const running = active.endsAt !== null;
  const busy = status === "saving";

  if (active.deepSpace && (running || active.deepSpaceBroken)) {
    return (
      <DeepSpaceOverlay
        clock={formatClock(remainingSec)}
        ruptured={active.deepSpaceBroken}
        busy={busy}
        activePartners={activePartners}
        onAbort={() => void abandonSession("leave")}
        onLeave={() => {
          clearActiveFocus();

          if (variant === "embedded") {
            onSettled?.();
            return;
          }

          router.replace("/dashboard");
        }}
      />
    );
  }

  if (variant === "embedded") {
    return (
      <div className="flex flex-col items-center gap-4">
        <span className="font-mono text-4xl tabular-nums">
          {formatClock(remainingSec)}
        </span>
        {interrupted ? (
          <p className="max-w-xs text-center text-sm leading-relaxed text-muted-foreground">
            Your timer was paused because you left the tab. Stay focused.
          </p>
        ) : null}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={togglePause}
            disabled={busy}
            className="rounded-full"
          >
            {running ? <Pause /> : <Play />}
            {running ? "Pause" : "Resume"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void endSession()}
            disabled={busy}
            className="text-muted-foreground"
          >
            End
          </Button>
        </div>
        <SyncStatus variant="session" />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-10">
      {petSpecies ? <PetAvatar species={petSpecies} size="sm" /> : null}

      <div className="relative flex size-60 items-center justify-center">
        <svg viewBox="0 0 200 200" className="absolute size-full -rotate-90">
          <circle
            cx="100"
            cy="100"
            r={RADIUS}
            fill="none"
            stroke="var(--muted)"
            strokeWidth="6"
          />
          <circle
            cx="100"
            cy="100"
            r={RADIUS}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={(CIRCUMFERENCE * remainingSec) / active.plannedSec}
            className="transition-[stroke-dashoffset] duration-300 ease-linear motion-reduce:transition-none"
          />
        </svg>
        <span className="font-mono text-5xl tabular-nums">
          {formatClock(remainingSec)}
        </span>
      </div>

      <p className="h-auto min-h-5 max-w-xs text-center text-sm leading-relaxed text-muted-foreground">
        {interrupted
          ? "Your timer was paused because you left the tab. Stay focused."
          : (active.taskName ?? "")}
      </p>

      <div className="flex w-full flex-col items-center gap-3">
        <Button size="cta" onClick={togglePause} disabled={busy}>
          {running ? <Pause /> : <Play />}
          {running ? "Pause" : "Resume"}
        </Button>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={reset}
            disabled={busy}
            className="text-xs text-muted-foreground"
          >
            Reset
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void endSession()}
            disabled={busy}
            className="text-xs text-muted-foreground"
          >
            End session
          </Button>
        </div>

        <SyncStatus variant="session" />
      </div>
    </div>
  );
}
