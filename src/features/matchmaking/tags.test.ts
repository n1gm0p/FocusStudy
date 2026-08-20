import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { updateMatchProfileSchema } from "./schema";
import { tagsFromProfile } from "./tags";

describe("match tags", () => {
  it("maps goals and interests to universal tags", () => {
    assert.deepEqual(tagsFromProfile("STUDY", "Research"), ["Research"]);
    assert.deepEqual(tagsFromProfile("STUDY", null), ["Exams"]);
    assert.deepEqual(tagsFromProfile(null, "Languages"), ["Languages"]);
    assert.deepEqual(tagsFromProfile("CODING", "Coding"), ["Coding"]);
  });
});

describe("updateMatchProfileSchema", () => {
  it("accepts a complete profile", () => {
    const parsed = updateMatchProfileSchema.parse({
      age: 18,
      studyLevel: "College",
      dailyGoalHours: 4,
      tags: ["Coding", "Coding"],
      bio: "  Learning quietly  ",
    });

    assert.equal(parsed.age, 18);
    assert.deepEqual(parsed.tags, ["Coding"]);
    assert.equal(parsed.bio, "Learning quietly");
  });

  it("rejects ages outside 13–99 and hours outside 1–12", () => {
    assert.equal(
      updateMatchProfileSchema.safeParse({
        age: 12,
        studyLevel: "School",
        dailyGoalHours: 2,
        tags: [],
        bio: null,
      }).success,
      false,
    );
    assert.equal(
      updateMatchProfileSchema.safeParse({
        age: 18,
        studyLevel: "School",
        dailyGoalHours: 13,
        tags: [],
        bio: null,
      }).success,
      false,
    );
  });
});
