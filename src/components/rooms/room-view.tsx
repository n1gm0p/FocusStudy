"use client";

/* @refresh reset */

import { DoorOpen } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useState,
  useTransition,
  useSyncExternalStore,
} from "react";

import { FocusTimer } from "@/components/focus/focus-timer";
import { DeepSpaceToggle } from "@/components/focus/deep-space-toggle";
import { BackLink } from "@/components/layout/back-link";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { DeleteRoomButton } from "@/components/rooms/delete-room-button";
import { RoomDeskGrid } from "@/components/rooms/room-desk-grid";
import { RoomOwnerMenu } from "@/components/rooms/room-owner-menu";
import { Button } from "@/components/ui/button";
import { FocusAvatar } from "@/components/ui/focus-avatar";
import { InsetGroup } from "@/components/ui/inset-group";
import {
  getActiveFocus,
  getNoActiveFocus,
  startActiveFocus,
  subscribeActiveFocus,
  writeActiveFocus,
} from "@/features/focus/active-session";
import { enterDeepSpaceFullscreen } from "@/features/focus/deep-space-fullscreen";
import {
  CUSTOM_MAX_MIN,
  CUSTOM_MIN_MIN,
  DEEP_WORK_SEC,
  POMODORO_SEC,
} from "@/features/focus/schema";
import {
  beginRoomFocusSession,
  getRoomState,
  joinRoom,
  leaveRoom,
  updateRoomSettings,
} from "@/features/rooms/actions";
import type {
  RoomLeaderboardEntry,
  RoomState,
} from "@/features/rooms/repository";
import { formatFocusDuration } from "@/lib/duration";
import { useRoomSocket } from "@/lib/realtime/use-room-socket";
import { cn } from "@/lib/utils";

function subscribeNoop(): () => void {
  return () => undefined;
}

type DurationPreset = "POMODORO" | "DEEP_WORK" | "CUSTOM";

function LeaderboardList({ entries }: { entries: RoomLeaderboardEntry[] }) {
  if (entries.length === 0) {
    return <EmptyState>No completed focus here yet.</EmptyState>;
  }

  return (
    <InsetGroup>
      <ul>
        {entries.map((entry, index) => (
          <li key={entry.userId} className="relative">
            {index > 0 ? (
              <div
                aria-hidden
                className="absolute top-0 right-4 left-14 h-px bg-border"
              />
            ) : null}
            <div className="flex items-center gap-3 px-4 py-3.5">
              <span className="w-5 text-center text-xs tabular-nums text-muted-foreground">
                {index + 1}
              </span>
              <FocusAvatar
                avatarUrl={entry.avatarUrl}
                petSpecies={entry.petSpecies}
                size="sm"
              />
              <div className="min-w-0 flex-1 text-left">
                <p className="truncate text-sm">@{entry.username}</p>
              </div>
              <p className="text-sm tabular-nums text-muted-foreground">
                {formatFocusDuration(entry.focusedSec)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </InsetGroup>
  );
}

function presetFromSec(sec: number): DurationPreset {
  if (sec === POMODORO_SEC) {
    return "POMODORO";
  }

  if (sec === DEEP_WORK_SEC) {
    return "DEEP_WORK";
  }

  return "CUSTOM";
}

export function RoomView({
  initial,
  isCreator,
  viewerId,
}: {
  initial: RoomState;
  isCreator: boolean;
  viewerId: string;
}) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deepSpace, setDeepSpace] = useState(false);
  const [preset, setPreset] = useState<DurationPreset>(() =>
    presetFromSec(initial.defaultFocusSec),
  );
  const [customMin, setCustomMin] = useState(() =>
    String(Math.round(initial.defaultFocusSec / 60)),
  );
  // Server snapshot is always false so the first client paint matches SSR.
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const storedFocus = useSyncExternalStore(
    subscribeActiveFocus,
    getActiveFocus,
    getNoActiveFocus,
  );
  const active = mounted ? storedFocus : null;

  const isAdmin = isCreator;
  const customMinutes = Number(customMin);
  const customValid =
    Number.isInteger(customMinutes) &&
    customMinutes >= CUSTOM_MIN_MIN &&
    customMinutes <= CUSTOM_MAX_MIN;

  const plannedSec =
    preset === "POMODORO"
      ? POMODORO_SEC
      : preset === "DEEP_WORK"
        ? DEEP_WORK_SEC
        : customMinutes * 60;

  const canStart = preset !== "CUSTOM" || customValid;
  const roomSessionActive = active?.roomId === state.id;
  const activePartners = state.participants
    .filter(
      (participant) =>
        participant.userId !== viewerId && participant.status === "FOCUSING",
    )
    .map((participant) => ({
      id: participant.userId,
      username: participant.username,
      avatarUrl: participant.avatarUrl,
      pet: participant.petSpecies
        ? { species: participant.petSpecies }
        : null,
    }));

  const refresh = useCallback(async () => {
    const result = await getRoomState(state.id);

    if (result.ok) {
      setState(result.state);
    }
  }, [state.id]);

  const { announcePresence, leaveRealtime } = useRoomSocket(
    state.id,
    () => {
      void refresh();
    },
  );

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      await joinRoom(state.slug);
      if (!cancelled) {
        await refresh();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [state.slug, refresh]);

  const onLeave = () => {
    setError(null);
    startTransition(async () => {
      leaveRealtime();
      const result = await leaveRoom(state.id);

      if (!result.ok) {
        setError(result.error ?? "Could not leave");
        return;
      }

      router.push("/rooms");
      router.refresh();
    });
  };

  const onToggleLeaderboard = () => {
    setError(null);
    startTransition(async () => {
      const next = !state.showLeaderboard;
      const result = await updateRoomSettings({
        roomId: state.id,
        showLeaderboard: next,
      });

      if (!result.ok) {
        setError(result.error ?? "Could not update settings");
        return;
      }

      await refresh();
    });
  };

  const onSaveDefaultDuration = () => {
    if (!canStart) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await updateRoomSettings({
        roomId: state.id,
        defaultFocusSec: plannedSec,
      });

      if (!result.ok) {
        setError(result.error ?? "Could not update settings");
        return;
      }

      await refresh();
    });
  };

  const onStartFocus = () => {
    if (!canStart) {
      return;
    }

    setError(null);
    setStarting(true);

    void (async () => {
      const result = await beginRoomFocusSession({
        roomId: state.id,
        plannedSec,
        taskName: null,
      });

      if (!result.ok) {
        setError(result.error ?? "Could not start");
        setStarting(false);
        return;
      }

      writeActiveFocus(
        startActiveFocus(
          {
            mode: "FOCUS",
            plannedSec,
            taskName: null,
            roomId: state.id,
            roomSlug: state.slug,
            deepSpace,
          },
          Date.now(),
        ),
      );

      if (deepSpace) {
        void enterDeepSpaceFullscreen();
      }

      setStarting(false);
      announcePresence();
      await refresh();
    })();
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-10">
      <div className="flex flex-col gap-6">
        <BackLink href="/rooms">All rooms</BackLink>
        <>
          <PageHeader
            title={state.name}
            subtitle={state.description ?? undefined}
            action={
              <div className="flex items-center gap-1">
                {isCreator ? <RoomOwnerMenu roomId={state.id} /> : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={onLeave}
                  className="rounded-full"
                >
                  <DoorOpen />
                  Leave Room
                </Button>
              </div>
            }
          />
        </>

        {roomSessionActive ? (
          <FocusTimer
            petSpecies={null}
            pet={null}
            variant="embedded"
            activePartners={activePartners}
            onSettled={() => {
              announcePresence();
              void refresh();
            }}
          />
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">Focus length</p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { value: "POMODORO" as const, label: "25 min" },
                    { value: "DEEP_WORK" as const, label: "60 min" },
                    { value: "CUSTOM" as const, label: "Custom" },
                  ] as const
                ).map((option) => (
                  <Button
                    key={option.value}
                    type="button"
                    size="sm"
                    variant={preset === option.value ? "default" : "outline"}
                    onClick={() => setPreset(option.value)}
                    className="rounded-full"
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
              {preset === "CUSTOM" ? (
                <input
                  type="number"
                  inputMode="numeric"
                  min={CUSTOM_MIN_MIN}
                  max={CUSTOM_MAX_MIN}
                  value={customMin}
                  onChange={(event) => setCustomMin(event.target.value)}
                  aria-invalid={!customValid}
                  className="h-11 rounded-2xl bg-muted/40 px-4 text-sm outline-none ring-1 ring-border/50 focus:ring-primary/30"
                />
              ) : null}
            </div>

            <DeepSpaceToggle checked={deepSpace} onCheckedChange={setDeepSpace} />

            <Button
              type="button"
              size="cta"
              disabled={starting || !canStart}
              onClick={onStartFocus}
            >
              {starting ? "Starting…" : "Start Focus"}
            </Button>
          </div>
        )}

        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>

      <section className="flex flex-col gap-4">
        <p className="px-1 text-xs tracking-wide text-muted-foreground">
          Here with you
        </p>
        <RoomDeskGrid key="desks-160" participants={state.participants} />
      </section>

      {state.showLeaderboard ? (
        <section className="flex flex-col gap-3">
          <p className="px-1 text-xs tracking-wide text-muted-foreground">
            Shared focus
          </p>
          <LeaderboardList entries={state.leaderboard} />
        </section>
      ) : null}

      {isAdmin ? (
        <InsetGroup>
          <div className="flex flex-col gap-3 px-4 py-4">
            <p className="text-xs tracking-wide text-muted-foreground">
              Room settings
            </p>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>Show shared focus totals</span>
              <button
                type="button"
                role="switch"
                aria-checked={state.showLeaderboard}
                disabled={pending}
                onClick={onToggleLeaderboard}
                className={cn(
                  "relative h-7 w-12 rounded-full transition-colors",
                  state.showLeaderboard ? "bg-foreground" : "bg-muted",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-0.5 left-0.5 size-6 rounded-full bg-background transition-transform",
                    state.showLeaderboard && "translate-x-5",
                  )}
                />
              </button>
            </label>
            <Button
              type="button"
              variant="outline"
              size="pill"
              disabled={pending || !canStart || roomSessionActive}
              onClick={onSaveDefaultDuration}
            >
              Save current length as default
            </Button>
            <DeleteRoomButton roomId={state.id} />
          </div>
        </InsetGroup>
      ) : null}

    </div>
  );
}
