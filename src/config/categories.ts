export const POST_CATEGORIES = [
  "Admissions",
  "Study",
  "Exams",
  "Career",
  "Languages",
  "STEM",
  "Medicine",
  "Humanities",
  "Arts",
] as const;

export type PostCategory = (typeof POST_CATEGORIES)[number];

export const MIN_POST_CATEGORIES = 0;
export const MAX_POST_CATEGORIES = 3;

const POST_CATEGORY_SET = new Set<string>(POST_CATEGORIES);

const POST_CATEGORY_BY_LOWER = new Map(
  POST_CATEGORIES.map((category) => [category.toLowerCase(), category]),
);

export function isPostCategory(value: string): value is PostCategory {
  return POST_CATEGORY_SET.has(value);
}

export function resolvePostCategory(value: string): PostCategory | null {
  const normalized = value.trim().replace(/^#+/, "").toLowerCase();
  return POST_CATEGORY_BY_LOWER.get(normalized) ?? null;
}
