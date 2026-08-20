"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";

import { FocusTimer } from "@/components/focus/focus-timer";
import { DeepSpaceToggle } from "@/components/focus/deep-space-toggle";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { SquadAccountabilityBoard } from "@/components/squads/squad-accountability-board";
import { SquadChat } from "@/components/squads/squad-chat";
import { LeaveSquadButton } from "@/components/squads/leave-squad-button";
import { SquadJudgment } from "@/components/squads/squad-judgment";
import { Button } from "@/components/ui/button";
import {
  getActiveFocus,
  getNoActiveFocus,
  startActiveFocus,
  subscribeActiveFocus,
  writeActiveFocus,
} from "@/features/focus/active-session";
import {
  CUSTOM_MAX_MIN,
  CUSTOM_MIN_MIN,
  DEEP_WORK_SEC,
  POMODORO_SEC,
} from "@/features/focus/schema";
import { beginRoomFocusSession, joinRoom } from "@/features/rooms/actions";
import { enterDeepSpaceFullscreen } from "@/features/focus/deep-space-fullscreen";
import type {
  SquadDojo,
  SquadMemberView,
  SquadMessageView,
} from "@/features/squads/get-dojo";
import { useSquadSocket } from "@/lib/realtime/use-squad-socket";

function subscribeNoop(): () => void {
  return () => undefined;
}

type DurationPreset = "POMODORO" | "DEEP_WORK" | "CUSTOM";

function presetFromSec(sec: number): DurationPreset {
  if (sec === POMODORO_SEC) {
    return "POMODORO";
  }

  if (sec === DEEP_WORK_SEC) {
    return "DEEP_WORK";
  }

  return "CUSTOM";
}

export function SquadRoomView({
  room,
  memberships,
  messages,
  viewerId,
  oath = null,
}: {
  room: SquadDojo["room"];
  memberships: SquadMemberView[];
  messages: SquadMessageView[];
  viewerId: string;
  oath?: { slackerId: string | null } | null;
}) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deepSpace, setDeepSpace] = useState(false);
  const [preset, setPreset] = useState<DurationPreset>(() =>
    presetFromSec(room.defaultFocusSec),
  );
  const [customMin, setCustomMin] = useState(() =>
    String(Math.round(room.defaultFocusSec / 60)),
  );
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const storedFocus = useSyncExternalStore(
    subscribeActiveFocus,
    getActiveFocus,
    getNoActiveFocus,
  );
  const active = mounted ? storedFocus : null;
  const roomSessionActive = active?.roomId === room.id;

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
  const activePartners = memberships
    .filter(
      (member) => member.userId !== viewerId && member.status === "FOCUSING",
    )
    .map((member) => ({
      id: member.userId,
      username: member.username,
      avatarUrl: member.avatarUrl,
      pet: member.petSpecies ? { species: member.petSpecies } : null,
    }));

  const [chatMessages, setChatMessages] = useState(messages);

  const refresh = useCallback(() => {
    router.refresh();
  }, [router]);

  const { announcePresence } = useSquadSocket(
    room.id,
    refresh,
    (newMessage) => {
      setChatMessages((rows) =>
        rows.some((row) => row.id === newMessage.id)
          ? rows
          : [...rows, newMessage],
      );
    },
  );

  useEffect(() => {
    void joinRoom(room.slug);
  }, [room.slug]);

  const onStartFocus = () => {
    if (!canStart) {
      return;
    }

    setError(null);
    setStarting(true);

    void (async () => {
      const result = await beginRoomFocusSession({
        roomId: room.id,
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
            roomId: room.id,
            roomSlug: room.slug,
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
      refresh();
    })();
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col gap-8">
      <div className="flex flex-col gap-6">
        <BackLink href="/match">Match</BackLink>
        <PageHeader
          title={room.name}
          subtitle={room.description ?? "Private squad. Hold each other to it."}
          action={oath ? undefined : <LeaveSquadButton roomId={room.id} />}
        />

        {roomSessionActive ? (
          <FocusTimer
            petSpecies={null}
            pet={null}
            variant="embedded"
            activePartners={activePartners}
            onSettled={() => {
              announcePresence();
              refresh();
            }}
          />
        ) : oath ? (
          <SquadJudgment
            roomId={room.id}
            isSlacker={oath.slackerId === viewerId}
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
                  className="h-11 max-w-xs rounded-2xl bg-muted/40 px-4 text-sm outline-none ring-1 ring-border/50 focus:ring-primary/30"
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

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        <SquadAccountabilityBoard memberships={memberships} />
        <SquadChat
          roomId={room.id}
          viewerId={viewerId}
          messages={chatMessages}
          onSent={(message) => {
            setChatMessages((rows) =>
              rows.some((row) => row.id === message.id)
                ? rows
                : [...rows, message],
            );
          }}
        />
      </div>
    </div>
  );
}
