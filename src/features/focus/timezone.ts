/**
 * IANA time-zone helpers for day bucketing.
 * Instants stay UTC in the database; civil days are derived here.
 */

export const TIMEZONE_COOKIE = "focus-tz";
export const DEFAULT_TIME_ZONE = "UTC";

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function resolveTimeZone(raw: string | null | undefined): string {
  if (!raw) {
    return DEFAULT_TIME_ZONE;
  }

  const trimmed = raw.trim();

  if (!trimmed || !isValidTimeZone(trimmed)) {
    return DEFAULT_TIME_ZONE;
  }

  return trimmed;
}

/** Civil day `YYYY-MM-DD` in the given IANA zone. */
export function focusDayIsoInTimeZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: resolveTimeZone(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    return focusDayIsoInTimeZone(date, DEFAULT_TIME_ZONE);
  }

  return `${year}-${month}-${day}`;
}

/** Add calendar days to a `YYYY-MM-DD` civil date. */
export function addIsoDay(isoDay: string, delta: number): string {
  const [year, month, day] = isoDay.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const next = new Date(Date.UTC(year, month - 1, day + delta));

  return [
    next.getUTCFullYear(),
    String(next.getUTCMonth() + 1).padStart(2, "0"),
    String(next.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

/** 0 = Sunday … 6 = Saturday, in the given zone. */
export function weekdayInTimeZone(date: Date, timeZone: string): number {
  const label = new Intl.DateTimeFormat("en-US", {
    timeZone: resolveTimeZone(timeZone),
    weekday: "short",
  }).format(date);

  const index = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    label,
  );

  return index === -1 ? 0 : index;
}

/** Monday of the civil week containing `date`, as `YYYY-MM-DD`. */
export function startOfWeekIso(date: Date, timeZone: string): string {
  const todayIso = focusDayIsoInTimeZone(date, timeZone);
  const daysFromMonday = (weekdayInTimeZone(date, timeZone) + 6) % 7;

  return addIsoDay(todayIso, -daysFromMonday);
}

const CIVIL_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isCivilDate(value: string): boolean {
  const match = CIVIL_DATE_RE.exec(value);

  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));

  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Offset of `timeZone` at `instant`: local wall time interpreted as UTC
 * minus the actual UTC instant. Positive east of Greenwich.
 */
function timeZoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);

  const value = (type: Intl.DateTimeFormatPartTypes) => {
    const part = parts.find((entry) => entry.type === type)?.value;
    return part ? Number(part) : NaN;
  };

  const asUtc = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    value("hour"),
    value("minute"),
    value("second"),
  );

  return asUtc - instant.getTime();
}

/** UTC instant of local midnight for a `YYYY-MM-DD` civil date in `timeZone`. */
export function startOfZonedDay(civilDate: string, timeZone: string): Date {
  const zone = resolveTimeZone(timeZone);

  if (!isCivilDate(civilDate)) {
    throw new Error("Invalid civil date");
  }

  const [year, month, day] = civilDate.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const utcGuess = Date.UTC(year, month - 1, day, 0, 0, 0);
  let instant = utcGuess - timeZoneOffsetMs(new Date(utcGuess), zone);
  instant = utcGuess - timeZoneOffsetMs(new Date(instant), zone);

  return new Date(instant);
}

/**
 * Half-open UTC window `[start, end)` covering one civil day in `timeZone`.
 */
export function zonedDayRange(
  civilDate: string,
  timeZone: string,
): { start: Date; end: Date } {
  const start = startOfZonedDay(civilDate, timeZone);
  const end = startOfZonedDay(addIsoDay(civilDate, 1), timeZone);

  return { start, end };
}
