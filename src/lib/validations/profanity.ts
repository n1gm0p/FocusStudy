/**
 * Translit slur roots for identifiers (usernames, channel handles).
 * Matching runs on a stripped string so `h_u_1` still hits `hui`.
 */
const PROFANITY_ROOTS = [
  "xyu",
  "hui",
  "huy",
  "pizd",
  "pidor",
  "blya",
  "suka",
  "ebat",
  "yoba",
  "mudak",
  "zalup",
  "chmo",
  "shlyuh",
  "ebla",
] as const;

/** Digit / lookalike substitutions applied before stripping non-letters. */
const LEET: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "8": "b",
  "@": "a",
  $: "s",
};

export const RESTRICTED_HANDLE_MESSAGE =
  "This handle contains restricted words or patterns.";

export const RESTRICTED_USERNAME_MESSAGE =
  "This username contains restricted words or patterns.";

function normalizeForProfanity(text: string): string {
  let mapped = "";

  for (const char of text.toLowerCase()) {
    mapped += LEET[char] ?? char;
  }

  return mapped.replace(/[^a-z]/g, "");
}

export function containsProfanity(text: string): boolean {
  const normalized = normalizeForProfanity(text);

  if (normalized.length === 0) {
    return false;
  }

  return PROFANITY_ROOTS.some((root) => normalized.includes(root));
}
