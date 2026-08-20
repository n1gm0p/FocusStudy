import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolvePostCategory } from "./categories";

describe("resolvePostCategory", () => {
  it("matches the canonical category name", () => {
    assert.equal(resolvePostCategory("Admissions"), "Admissions");
  });

  it("is case-insensitive and strips a hash", () => {
    assert.equal(resolvePostCategory("#admissions"), "Admissions");
  });

  it("rejects unknown labels", () => {
    assert.equal(resolvePostCategory("north-america"), null);
  });
});
