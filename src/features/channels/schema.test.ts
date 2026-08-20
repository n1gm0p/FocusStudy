import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createPostSchema } from "./schema";

describe("createPostSchema tags", () => {
  const base = {
    channelId: "channel-1",
    content: "Advice",
  };

  it("accepts 1–3 fixed categories", () => {
    const parsed = createPostSchema.safeParse({
      ...base,
      tags: ["Admissions", "Study"],
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.deepEqual(parsed.data.tags, ["Admissions", "Study"]);
    }
  });

  it("accepts an empty list", () => {
    const parsed = createPostSchema.safeParse({
      ...base,
      tags: [],
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.deepEqual(parsed.data.tags, []);
    }
  });

  it("defaults omitted tags to an empty list", () => {
    const parsed = createPostSchema.safeParse(base);
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.deepEqual(parsed.data.tags, []);
    }
  });

  it("rejects free-form tags", () => {
    const parsed = createPostSchema.safeParse({
      ...base,
      tags: ["north-america"],
    });
    assert.equal(parsed.success, false);
  });

  it("rejects more than three categories", () => {
    const parsed = createPostSchema.safeParse({
      ...base,
      tags: ["Admissions", "Study", "Exams", "Career"],
    });
    assert.equal(parsed.success, false);
  });
});
