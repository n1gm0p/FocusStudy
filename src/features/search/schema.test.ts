import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { tagSearchQuerySchema } from "./schema";

describe("tagSearchQuerySchema", () => {
  it("resolves a category name", () => {
    const parsed = tagSearchQuerySchema.safeParse("#Admissions");
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data, "Admissions");
    }
  });

  it("rejects labels outside the taxonomy", () => {
    const parsed = tagSearchQuerySchema.safeParse("North America");
    assert.equal(parsed.success, false);
  });
});
