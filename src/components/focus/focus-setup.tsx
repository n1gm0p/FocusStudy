"use client";

import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { DeepSpaceToggle } from "@/components/focus/deep-space-toggle";
import { SyncStatus } from "@/components/focus/sync-status";
import { useFocusSync } from "@/components/focus/use-focus-sync";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  startActiveFocus,
  writeActiveFocus,
} from "@/features/focus/active-session";
import { announceFocusing } from "@/features/focus/actions";
import { enterDeepSpaceFullscreen } from "@/features/focus/deep-space-fullscreen";
import {
  CUSTOM_MAX_MIN,
  CUSTOM_MIN_MIN,
  DEEP_WORK_SEC,
  MAX_TASK_NAME_LENGTH,
  POMODORO_SEC,
} from "@/features/focus/schema";
import { goOfflineCapable, isBrowserOffline } from "@/lib/offline-nav";

type Preset = "POMODORO" | "DEEP_WORK" | "CUSTOM";

const PRESETS: { value: Preset; label: string; hint: string }[] = [
  { value: "POMODORO", label: "Pomodoro", hint: "25 min" },
  { value: "DEEP_WORK", label: "Deep Work", hint: "60 min" },
  { value: "CUSTOM", label: "Custom", hint: "" },
];

const DEFAULT_CUSTOM_MIN = 45;

export function FocusSetup() {
  const router = useRouter();
  const [preset, setPreset] = useState<Preset>("POMODORO");
  const [customMin, setCustomMin] = useState(String(DEFAULT_CUSTOM_MIN));
  const [task, setTask] = useState("");
  const [deepSpace, setDeepSpace] = useState(false);
  const [starting, setStarting] = useState(false);

  useFocusSync();

  const customMinutes = Number(customMin);
  const customValid =
    Number.isInteger(customMinutes) &&
    customMinutes >= CUSTOM_MIN_MIN &&
    customMinutes <= CUSTOM_MAX_MIN;
  const canStart = preset !== "CUSTOM" || customValid;

  const plannedSecFor = (): number => {
    if (preset === "POMODORO") {
      return POMODORO_SEC;
    }

    if (preset === "DEEP_WORK") {
      return DEEP_WORK_SEC;
    }

    return customMinutes * 60;
  };

  const start = () => {
    if (!canStart) {
      return;
    }

    setStarting(true);
    const plannedSec = plannedSecFor();
    writeActiveFocus(
      startActiveFocus(
        {
          mode: "FOCUS",
          plannedSec,
          taskName: task.trim() === "" ? null : task.trim(),
          deepSpace,
        },
        Date.now(),
      ),
    );

    if (deepSpace) {
      void enterDeepSpaceFullscreen();
    }

    // Offline: full document load so the service worker can serve the shell.
    if (isBrowserOffline()) {
      goOfflineCapable("/focus/session");
      return;
    }

    void announceFocusing({ remainingSec: plannedSec, started: true });
    router.push("/focus/session");
  };

  return (
    <div className="flex w-full flex-col gap-10">
      <div className="flex flex-col gap-6">
        <Link
          href="/dashboard"
          aria-label="Back to home"
          className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <h1 className="font-heading text-xl font-medium tracking-tight">
          How long are you focusing?
        </h1>
      </div>

      <div className="flex flex-col gap-2">
        {PRESETS.map((option) => (
          <Button
            key={option.value}
            variant="outline"
            aria-pressed={option.value === preset}
            onClick={() => setPreset(option.value)}
            className={`h-12 w-full justify-between rounded-2xl px-4 text-base ${
              option.value === preset ? "border-foreground bg-muted" : ""
            }`}
          >
            <span>{option.label}</span>
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              {option.hint}
              {option.value === preset ? (
                <Check className="text-foreground" aria-hidden />
              ) : null}
            </span>
          </Button>
        ))}
      </div>

      {preset === "CUSTOM" ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="custom-minutes">Minutes</Label>
          <Input
            id="custom-minutes"
            type="number"
            inputMode="numeric"
            min={CUSTOM_MIN_MIN}
            max={CUSTOM_MAX_MIN}
            value={customMin}
            onChange={(event) => setCustomMin(event.target.value)}
            aria-invalid={!customValid}
            className="h-12 rounded-2xl px-4 text-base"
          />
          {customValid ? null : (
            <p className="text-sm text-muted-foreground">
              Between {CUSTOM_MIN_MIN} and {CUSTOM_MAX_MIN} minutes.
            </p>
          )}
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <Label htmlFor="task">Task</Label>
        <Input
          id="task"
          value={task}
          maxLength={MAX_TASK_NAME_LENGTH}
          placeholder="coding"
          onChange={(event) => setTask(event.target.value)}
          className="h-12 rounded-2xl px-4 text-base"
        />
      </div>

      <DeepSpaceToggle checked={deepSpace} onCheckedChange={setDeepSpace} />

      <Button size="cta" disabled={!canStart || starting} onClick={start}>
        Start Focus
      </Button>

      <SyncStatus />
    </div>
  );
}
