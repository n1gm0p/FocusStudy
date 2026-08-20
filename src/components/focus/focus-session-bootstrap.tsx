"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

import {
  getActiveFocus,
  startActiveFocus,
  writeActiveFocus,
} from "@/features/focus/active-session";
import { announceFocusing } from "@/features/focus/actions";
import {
  MAX_PLANNED_SEC,
  MAX_TASK_NAME_LENGTH,
  MIN_PLANNED_SEC,
} from "@/features/focus/schema";

function parsePlannedSec(raw: string | null): number | null {
  if (!raw) {
    return null;
  }

  const value = Number(raw);

  if (!Number.isInteger(value)) {
    return null;
  }

  if (value < MIN_PLANNED_SEC || value > MAX_PLANNED_SEC) {
    return null;
  }

  return value;
}

/** Starts a solo focus block from `/focus/session?...` query params. */
export function FocusSessionBootstrap() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const booted = useRef(false);

  useEffect(() => {
    if (booted.current) {
      return;
    }

    const mode = searchParams.get("mode");
    const plannedSec = parsePlannedSec(searchParams.get("plannedSec"));
    const taskRaw = searchParams.get("taskName");

    if (mode !== "FOCUS" || plannedSec === null) {
      return;
    }

    booted.current = true;

    if (!getActiveFocus()) {
      const taskName =
        taskRaw && taskRaw.trim()
          ? taskRaw.trim().slice(0, MAX_TASK_NAME_LENGTH)
          : null;

      writeActiveFocus(
        startActiveFocus(
          {
            mode: "FOCUS",
            plannedSec,
            taskName,
          },
          Date.now(),
        ),
      );
      void announceFocusing({ remainingSec: plannedSec, started: true });
    }

    router.replace("/focus/session");
  }, [searchParams, router]);

  return null;
}
