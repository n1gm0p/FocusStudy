"use client";

import { useEffect } from "react";

import { TIMEZONE_COOKIE } from "@/features/focus/timezone";

/** Persist the browser IANA zone so RSC analytics can bucket civil days. */
export function TimezoneSync() {
  useEffect(() => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    if (!timeZone) {
      return;
    }

    const raw = document.cookie
      .split("; ")
      .find((row) => row.startsWith(`${TIMEZONE_COOKIE}=`))
      ?.slice(TIMEZONE_COOKIE.length + 1);
    const current = raw ? decodeURIComponent(raw) : null;

    if (current === timeZone) {
      return;
    }

    document.cookie = `${TIMEZONE_COOKIE}=${encodeURIComponent(timeZone)}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  return null;
}
