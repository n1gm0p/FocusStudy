"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import {
  focusActivityLevel,
  type FocusActivityLevel,
} from "@/features/focus/analytics";
import { focusDayIsoInTimeZone } from "@/features/focus/timezone";
import { formatFocusDuration } from "@/lib/duration";
import { cn } from "@/lib/utils";

const MONTHS_IN_VIEW = 3;

const LEVEL_COLOR: Record<FocusActivityLevel, string | null> = {
  0: null,
  1: "#adb5bd",
  2: "#6c757d",
  3: "#495057",
};

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

type GridDay = {
  iso: string;
  date: Date;
  inWindow: boolean;
  focusedSec: number;
  level: FocusActivityLevel;
};

function startOfLocalWeek(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysFromMonday = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - daysFromMonday);

  return copy;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + delta, 1);
}

function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

function toIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatMonthRange(start: Date, end: Date): string {
  const sameYear = start.getFullYear() === end.getFullYear();

  const startLabel = start.toLocaleDateString("en-US", {
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
  const endLabel = end.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });

  return `${startLabel} – ${endLabel}`;
}

function buildWeeks(
  windowStart: Date,
  windowEnd: Date,
  dailySec: Record<string, number>,
): GridDay[][] {
  const rangeStart = startOfLocalWeek(startOfMonth(windowStart));
  const last = endOfMonth(windowEnd);
  const lastWeekStart = startOfLocalWeek(last);
  const rangeEnd = new Date(lastWeekStart);
  rangeEnd.setDate(rangeEnd.getDate() + 6);

  const windowStartMs = startOfMonth(windowStart).getTime();
  const windowEndMs = endOfMonth(windowEnd).getTime();

  const weeks: GridDay[][] = [];
  const cursor = new Date(rangeStart);

  while (cursor.getTime() <= rangeEnd.getTime()) {
    const week: GridDay[] = [];

    for (let i = 0; i < 7; i += 1) {
      const date = new Date(cursor);
      const iso = toIso(date);
      const focusedSec = dailySec[iso] ?? 0;
      const dayMs = date.getTime();
      const inWindow = dayMs >= windowStartMs && dayMs <= windowEndMs;

      week.push({
        iso,
        date,
        inWindow,
        focusedSec,
        level: focusActivityLevel(focusedSec),
      });
      cursor.setDate(cursor.getDate() + 1);
    }

    weeks.push(week);
  }

  return weeks;
}

function monthLabelsForWeeks(weeks: GridDay[][]): (string | null)[] {
  let lastLabeledMonth = -1;

  return weeks.map((week) => {
    const labelDay =
      week.find((day) => day.inWindow && day.date.getDate() === 1) ??
      week.find((day) => day.inWindow && day.date.getDate() <= 7);

    if (!labelDay) {
      return null;
    }

    const month = labelDay.date.getMonth();

    if (month === lastLabeledMonth) {
      return null;
    }

    lastLabeledMonth = month;

    return labelDay.date.toLocaleDateString("en-US", { month: "short" });
  });
}

export function FocusActivityGrid({
  sessions,
}: {
  sessions: { startedAt: string; elapsedSec: number }[];
}) {
  const dailySec = useMemo(() => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const byDay: Record<string, number> = {};

    for (const session of sessions) {
      const key = focusDayIsoInTimeZone(new Date(session.startedAt), timeZone);
      byDay[key] = (byDay[key] ?? 0) + session.elapsedSec;
    }

    return byDay;
  }, [sessions]);

  const currentMonth = useMemo(() => startOfMonth(new Date()), []);
  const [endMonth, setEndMonth] = useState(currentMonth);

  const windowEnd = endMonth;
  const windowStart = useMemo(
    () => addMonths(windowEnd, -(MONTHS_IN_VIEW - 1)),
    [windowEnd],
  );
  const canGoForward = endMonth.getTime() < currentMonth.getTime();

  const weeks = useMemo(
    () => buildWeeks(windowStart, windowEnd, dailySec),
    [windowStart, windowEnd, dailySec],
  );
  const monthLabels = useMemo(() => monthLabelsForWeeks(weeks), [weeks]);

  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-background px-4 py-5 sm:px-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm font-medium tracking-tight">Focus</p>
          <p className="text-xs text-muted-foreground">
            {formatMonthRange(windowStart, windowEnd)}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Earlier months"
            onClick={() => setEndMonth((prev) => addMonths(prev, -1))}
            className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeft className="size-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label="Later months"
            disabled={!canGoForward}
            onClick={() =>
              setEndMonth((prev) => {
                const next = addMonths(prev, 1);

                return next.getTime() > currentMonth.getTime()
                  ? currentMonth
                  : next;
              })
            }
            className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
          >
            <ChevronRight className="size-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="inline-flex min-w-full flex-col gap-1.5">
          <div
            className="grid gap-1"
            style={{
              gridTemplateColumns: `2.25rem repeat(${weeks.length}, minmax(0, 1fr))`,
            }}
          >
            <span aria-hidden />
            {monthLabels.map((label, index) => (
              <span
                key={`m-${index}`}
                className="truncate text-[10px] leading-none text-muted-foreground"
              >
                {label ?? ""}
              </span>
            ))}
          </div>

          <div
            className="grid gap-1"
            style={{
              gridTemplateColumns: `2.25rem repeat(${weeks.length}, minmax(0, 1fr))`,
              gridTemplateRows: "repeat(7, minmax(0, 1fr))",
            }}
          >
            {WEEKDAY_LABELS.map((label, row) => (
              <div key={label} className="contents">
                <span className="flex items-center text-[10px] leading-none text-muted-foreground">
                  {label}
                </span>
                {weeks.map((week) => {
                  const day = week[row];

                  if (!day) {
                    return <span key={`${label}-empty-${week[0]?.iso}`} />;
                  }

                  const color =
                    day.inWindow && day.level > 0
                      ? LEVEL_COLOR[day.level]
                      : null;
                  const title = day.inWindow
                    ? `${day.date.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })} · ${
                        day.focusedSec > 0
                          ? formatFocusDuration(day.focusedSec)
                          : "No focus"
                      }`
                    : undefined;

                  return (
                    <span
                      key={day.iso}
                      title={title}
                      aria-label={title}
                      className={cn(
                        "aspect-square w-full min-h-2.5 rounded-[3px] bg-muted",
                        !day.inWindow && "opacity-30",
                      )}
                      style={color ? { backgroundColor: color } : undefined}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 px-0.5">
        {(
          [
            { color: "#adb5bd", label: "1–3h" },
            { color: "#6c757d", label: "4–6h" },
            { color: "#495057", label: "7h+" },
          ] as const
        ).map((item) => (
          <li
            key={item.label}
            className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground"
          >
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-[3px]"
              style={{ backgroundColor: item.color }}
            />
            {item.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
