import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { decideSquadOath } from "./health";
import { SQUAD_STATUS_ACTIVE, SQUAD_STATUS_FROZEN } from "./schema";

describe("Squad blood oath", () => {
  const today = "2026-08-17";
  const members = [
    { userId: "alpha", streakDays: 4 },
    { userId: "beta", streakDays: 0 },
  ];

  it("freezes when a member's streak is 0", () => {
    assert.deepEqual(
      decideSquadOath({
        squadStatus: SQUAD_STATUS_ACTIVE,
        lastGraceDate: null,
        todayIso: today,
        members,
      }),
      { kind: "breach", slackerId: "beta" },
    );
  });

  it("does not re-freeze on the grace day", () => {
    assert.deepEqual(
      decideSquadOath({
        squadStatus: SQUAD_STATUS_ACTIVE,
        lastGraceDate: today,
        todayIso: today,
        members,
      }),
      { kind: "active" },
    );
  });

  it("leaves an already frozen squad untouched", () => {
    assert.deepEqual(
      decideSquadOath({
        squadStatus: SQUAD_STATUS_FROZEN,
        lastGraceDate: null,
        todayIso: today,
        members,
      }),
      { kind: "frozen" },
    );
  });

  it("stays active when every member still has a streak", () => {
    assert.deepEqual(
      decideSquadOath({
        squadStatus: SQUAD_STATUS_ACTIVE,
        lastGraceDate: null,
        todayIso: today,
        members: [
          { userId: "alpha", streakDays: 3 },
          { userId: "beta", streakDays: 5 },
        ],
      }),
      { kind: "active" },
    );
  });
});
