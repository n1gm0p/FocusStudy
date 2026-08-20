import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isSquadEligible, SQUAD_MIN_STREAK } from "./schema";

describe("Squad gatekeeper", () => {
  it("requires a 3-day streak", () => {
    assert.equal(SQUAD_MIN_STREAK, 3);
    assert.equal(isSquadEligible(0), false);
    assert.equal(isSquadEligible(2), false);
    assert.equal(isSquadEligible(3), true);
    assert.equal(isSquadEligible(10), true);
  });
});
