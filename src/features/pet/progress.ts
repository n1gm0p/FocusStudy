const XP_PER_LEVEL = 1000;

/**
 * One XP per focused minute, and only for a session that ran to the end — a
 * session the user walked away from earns nothing.
 */
export function focusSessionXp(elapsedSec: number): number {
  return Math.max(0, Math.round(elapsedSec / 60));
}

export type PetProgress = {
  level: number;
  xpIntoLevel: number;
  xpPerLevel: number;
  percent: number;
};

/** Level is derived from stored experience — never a second counter in the DB. */
export function getPetProgress(experience: number): PetProgress {
  const xp = Math.max(0, experience);
  const xpIntoLevel = xp % XP_PER_LEVEL;

  return {
    level: Math.floor(xp / XP_PER_LEVEL) + 1,
    xpIntoLevel,
    xpPerLevel: XP_PER_LEVEL,
    percent: Math.round((xpIntoLevel / XP_PER_LEVEL) * 100),
  };
}
