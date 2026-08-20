import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { containsProfanity } from "./profanity";

describe("containsProfanity", () => {
  it("allows ordinary identifiers", () => {
    assert.equal(containsProfanity("daniel"), false);
    assert.equal(containsProfanity("frontend-daily"), false);
    assert.equal(containsProfanity(""), false);
  });

  it("catches listed translit roots", () => {
    assert.equal(containsProfanity("hui"), true);
    assert.equal(containsProfanity("PizdaFan"), true);
    assert.equal(containsProfanity("xx-pidor-xx"), true);
  });

  it("ignores separators and leetspeak padding", () => {
    assert.equal(containsProfanity("h_u_1"), true);
    assert.equal(containsProfanity("s.u.k.a"), true);
    assert.equal(containsProfanity("BLYA"), true);
  });
});
