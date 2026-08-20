import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  focusDayIsoInTimeZone,
  isCivilDate,
  startOfZonedDay,
  zonedDayRange,
} from "./timezone";

describe("zonedDayRange", () => {
  it("maps a Moscow civil day to UTC+3 midnight bounds", () => {
    const { start, end } = zonedDayRange("2026-08-16", "Europe/Moscow");

    assert.equal(start.toISOString(), "2026-08-15T21:00:00.000Z");
    assert.equal(end.toISOString(), "2026-08-16T21:00:00.000Z");
  });

  it("keeps UTC civil days on UTC midnight", () => {
    const { start, end } = zonedDayRange("2026-08-16", "UTC");

    assert.equal(start.toISOString(), "2026-08-16T00:00:00.000Z");
    assert.equal(end.toISOString(), "2026-08-17T00:00:00.000Z");
  });

  it("round-trips local midnight back to the same civil date", () => {
    const civilDate = "2026-08-16";
    const timeZone = "America/Los_Angeles";
    const start = startOfZonedDay(civilDate, timeZone);

    assert.equal(focusDayIsoInTimeZone(start, timeZone), civilDate);
    assert.equal(start.toISOString(), "2026-08-16T07:00:00.000Z");
  });

  it("rejects impossible calendar dates", () => {
    assert.equal(isCivilDate("2026-08-16"), true);
    assert.equal(isCivilDate("2026-02-31"), false);
    assert.equal(isCivilDate("16-08-2026"), false);
  });
});
