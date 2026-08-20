import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  evaluateSessionTiming,
  focusDayIsoUtc,
  focusDayKeyUtc,
  MAX_COMPLETED_FOCUS_SEC_PER_UTC_DAY,
  MAX_ELAPSED_SEC_PER_REQUEST,
  SESSION_MAX_AGE_MS,
  startOfUtcDay,
} from "./session-rules";
import { computeCurrentStreak, computeLongestStreak } from "./streak";
import { focusDayIsoInTimeZone } from "./timezone";
import { focusSessionXp } from "@/features/pet/progress";

describe("evaluateSessionTiming (H1)", () => {
  const now = Date.UTC(2026, 7, 12, 15, 0, 0);
  const plannedSec = 25 * 60;

  it("accepts a completed session within age and planned bounds", () => {
    const result = evaluateSessionTiming(
      {
        plannedSec,
        elapsedSec: plannedSec,
        startedAtMs: now - plannedSec * 1000,
      },
      now,
    );

    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.completed, true);
      assert.equal(result.creditedSec, plannedSec);
      assert.equal(focusSessionXp(result.creditedSec), 25);
    }
  });

  it("clamps elapsedSec above plannedSec and credits only the plan", () => {
    const result = evaluateSessionTiming(
      {
        plannedSec,
        elapsedSec: plannedSec * 2,
        startedAtMs: now - plannedSec * 2 * 1000,
      },
      now,
    );

    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.completed, true);
      assert.equal(result.elapsedSec, plannedSec);
      assert.equal(result.creditedSec, plannedSec);
      assert.equal(focusSessionXp(result.creditedSec), 25);
    }
  });

  it("rejects elapsedSec above the 4-hour request cap", () => {
    const result = evaluateSessionTiming(
      {
        plannedSec,
        elapsedSec: MAX_ELAPSED_SEC_PER_REQUEST + 1,
        startedAtMs: now - plannedSec * 1000,
      },
      now,
    );

    assert.equal(result.ok, false);
  });

  it("rejects multi-day backdated starts (48h trust bypass)", () => {
    const result = evaluateSessionTiming(
      {
        plannedSec: 4 * 60 * 60,
        elapsedSec: 4 * 60 * 60,
        startedAtMs: now - 48 * 60 * 60 * 1000,
      },
      now,
    );

    assert.equal(result.ok, false);
  });

  it("allows pauses: wall clock may exceed elapsed", () => {
    const result = evaluateSessionTiming(
      {
        plannedSec,
        elapsedSec: plannedSec,
        // Started 40 minutes ago, but only 25 minutes of focus (pause in between).
        startedAtMs: now - 40 * 60 * 1000,
      },
      now,
    );

    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.completed, true);
    }
  });

  it("rejects a start time in the future", () => {
    const result = evaluateSessionTiming(
      {
        plannedSec,
        elapsedSec: plannedSec,
        startedAtMs: now + 10 * 60 * 1000,
      },
      now,
    );

    assert.equal(result.ok, false);
  });

  it("rejects sessions older than SESSION_MAX_AGE_MS", () => {
    const result = evaluateSessionTiming(
      {
        plannedSec,
        elapsedSec: plannedSec,
        startedAtMs: now - SESSION_MAX_AGE_MS - 10 * 60 * 1000,
      },
      now,
    );

    assert.equal(result.ok, false);
  });

  it("rejects a claimed finish still in the future", () => {
    const result = evaluateSessionTiming(
      {
        plannedSec,
        elapsedSec: plannedSec,
        startedAtMs: now,
      },
      now,
    );

    assert.equal(result.ok, false);
  });

  it("credits 0 XP-seconds for interrupted sessions", () => {
    const result = evaluateSessionTiming(
      {
        plannedSec,
        elapsedSec: 10 * 60,
        startedAtMs: now - 10 * 60 * 1000,
      },
      now,
    );

    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.completed, false);
      assert.equal(result.creditedSec, 0);
      assert.equal(focusSessionXp(result.creditedSec), 0);
    }
  });

  it("exposes a finite daily completed-focus cap", () => {
    assert.ok(MAX_COMPLETED_FOCUS_SEC_PER_UTC_DAY >= 8 * 60 * 60);
    assert.ok(MAX_COMPLETED_FOCUS_SEC_PER_UTC_DAY <= 16 * 60 * 60);
  });
});

describe("UTC day keys (H5)", () => {
  it("focusDayIsoUtc is timezone-independent for the same Instant", () => {
    // 2026-08-12 01:30 UTC+3 == 2026-08-11 22:30 UTC
    const localEveningNearMidnight = new Date("2026-08-11T22:30:00.000Z");

    assert.equal(focusDayIsoUtc(localEveningNearMidnight), "2026-08-11");
    assert.equal(focusDayKeyUtc(localEveningNearMidnight), "2026-7-11");
  });

  it("startOfUtcDay truncates to UTC midnight", () => {
    const mid = new Date("2026-08-12T15:45:30.000Z");
    const start = startOfUtcDay(mid);

    assert.equal(start.toISOString(), "2026-08-12T00:00:00.000Z");
  });
});

describe("civil-day bucketing (H5)", () => {
  it("puts a late-evening UTC instant on the next day in Europe/Moscow", () => {
    const instant = new Date("2026-08-11T22:30:00.000Z");

    assert.equal(focusDayIsoUtc(instant), "2026-08-11");
    assert.equal(focusDayIsoInTimeZone(instant, "Europe/Moscow"), "2026-08-12");
  });

  it("counts streak by viewer timezone, not UTC", () => {
    const now = new Date("2026-08-12T12:00:00.000Z");
    const dates = [
      new Date("2026-08-11T22:30:00.000Z"),
      new Date("2026-08-12T10:00:00.000Z"),
    ];

    assert.equal(computeCurrentStreak(dates, now, "UTC"), 2);
    assert.equal(computeCurrentStreak(dates, now, "Europe/Moscow"), 1);
    assert.equal(computeLongestStreak(dates, "Europe/Moscow"), 1);
  });

  it("does not break streak when today has no session yet", () => {
    const now = new Date("2026-08-12T12:00:00.000Z");
    const dates = [new Date("2026-08-11T10:00:00.000Z")];

    assert.equal(computeCurrentStreak(dates, now, "UTC"), 1);
  });
});
