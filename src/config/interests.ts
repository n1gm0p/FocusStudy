/**
 * Shared interest / match tags for profile + matchmaking.
 * Keep in sync with Prisma `InterestBadge` and post category themes.
 */
export const INTEREST_TAGS = [
  "STEM",
  "Medicine",
  "Humanities",
  "Arts",
  "Languages",
  "Law",
  "Admissions",
  "Exams",
  "Research",
  "Writing",
  "Coding",
  "Design",
] as const;

export type InterestTag = (typeof INTEREST_TAGS)[number];

const INTEREST_TAG_SET = new Set<string>(INTEREST_TAGS);

export function isInterestTag(value: string): value is InterestTag {
  return INTEREST_TAG_SET.has(value);
}
