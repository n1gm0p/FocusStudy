import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  calculateMatchScore,
  MIN_MATCH_SCORE,
  rankMatchCandidates,
} from "./score";

describe("calculateMatchScore", () => {
  it("counts each shared tag once", () => {
    assert.equal(
      calculateMatchScore(
        { tags: ["Coding", "Exams"] },
        { tags: ["Coding", "Exams", "STEM"] },
      ),
      2,
    );
  });

  it("adds a point for the same study level and daily goal", () => {
    assert.equal(
      calculateMatchScore(
        {
          tags: ["Coding"],
          studyLevel: "University",
          dailyGoalHours: 4,
        },
        {
          tags: ["Design"],
          studyLevel: "University",
          dailyGoalHours: 4,
        },
      ),
      2,
    );
  });

  it("does not count a single shared tag as enough", () => {
    assert.equal(
      calculateMatchScore(
        { tags: ["Coding"] },
        { tags: ["Coding", "STEM"] },
      ),
      1,
    );
    assert.ok(
      calculateMatchScore(
        { tags: ["Coding"] },
        { tags: ["Coding", "STEM"] },
      ) < MIN_MATCH_SCORE,
    );
  });

  it("adds 2 when IANA zones match exactly", () => {
    assert.equal(
      calculateMatchScore(
        { tags: ["Coding"], timezone: "Europe/London" },
        { tags: ["Design"], timezone: "Europe/London" },
      ),
      2,
    );
  });

  it("adds 1 when zones share a region", () => {
    assert.equal(
      calculateMatchScore(
        { tags: ["Coding"], timezone: "Europe/London" },
        { tags: ["Design"], timezone: "Europe/Paris" },
      ),
      1,
    );
  });
});

describe("rankMatchCandidates", () => {
  it("keeps score >= 2 and sorts the strongest overlap first", () => {
    const ranked = rankMatchCandidates({ tags: ["Coding", "Exams"] }, [
      { tags: ["STEM"], id: "miss" },
      { tags: ["Coding"], id: "weak" },
      { tags: ["Coding", "Exams", "STEM"], id: "strong" },
      { tags: ["Exams", "Coding"], id: "good" },
    ]);

    assert.deepEqual(
      ranked.map((candidate) => candidate.id),
      ["strong", "good"],
    );
  });

  it("drops low-score candidates when threshold stays enabled", () => {
    const ranked = rankMatchCandidates({ tags: ["Coding"] }, [
      { tags: ["Coding"], id: "weak" },
      { tags: ["STEM"], id: "miss" },
    ]);

    assert.deepEqual(ranked, []);
  });
});
