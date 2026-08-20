import type { FocusGoal, InterestBadge } from "@/generated/prisma/enums";
import {
  INTEREST_TAGS,
  isInterestTag,
  type InterestTag,
} from "@/config/interests";

export const MATCH_TAGS = INTEREST_TAGS;

export type MatchTag = InterestTag;

export { isInterestTag as isMatchTag };

/** Quiet labels for the match card — derived from onboarding, not free text. */
export function tagsFromProfile(
  goal: FocusGoal | null,
  interest: InterestBadge | null,
): MatchTag[] {
  const tags: MatchTag[] = [];

  if (interest && isInterestTag(interest)) {
    tags.push(interest);
  }

  if (goal === "CODING" && !tags.includes("Coding")) {
    tags.push("Coding");
  }

  if (goal === "READING" && !tags.includes("Writing")) {
    tags.push("Writing");
  }

  if (goal === "STUDY" && !tags.includes("Research") && !tags.includes("Exams")) {
    tags.push("Exams");
  }

  return tags;
}
