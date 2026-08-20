export const MIN_MATCH_SCORE = 2;

export type MatchScoreProfile = {
  tags: readonly string[];
  studyLevel?: string | null;
  dailyGoalHours?: number | null;
  timezone?: string | null;
};

function timezoneRegion(timeZone: string): string | null {
  const region = timeZone.split("/")[0]?.trim();
  return region ? region : null;
}

function timezoneBonus(
  userZone: string | null | undefined,
  candidateZone: string | null | undefined,
): number {
  if (!userZone || !candidateZone) {
    return 0;
  }

  if (userZone === candidateZone) {
    return 2;
  }

  const userRegion = timezoneRegion(userZone);
  const candidateRegion = timezoneRegion(candidateZone);

  if (userRegion && userRegion === candidateRegion) {
    return 1;
  }

  return 0;
}

/** +1 per shared tag, plus bonuses for level, daily goal, and timezone. */
export function calculateMatchScore(
  userProfile: MatchScoreProfile,
  candidateProfile: MatchScoreProfile,
): number {
  const log = {
    user: "userId" in candidateProfile ? candidateProfile.userId : "unknown",
    score: 0,
    matches: [] as string[],
  };
  const candidateTags = new Set(candidateProfile.tags);
  let score = 0;

  for (const tag of new Set(userProfile.tags)) {
    if (candidateTags.has(tag)) {
      score += 1;
      log.matches.push(`tag:${tag}`);
    }
  }

  if (
    userProfile.studyLevel &&
    userProfile.studyLevel === candidateProfile.studyLevel
  ) {
    score += 1;
    log.matches.push("study_level");
  }

  if (
    userProfile.dailyGoalHours != null &&
    userProfile.dailyGoalHours === candidateProfile.dailyGoalHours
  ) {
    score += 1;
    log.matches.push("daily_goal");
  }

  const timeZoneScore = timezoneBonus(
    userProfile.timezone,
    candidateProfile.timezone,
  );
  score += timeZoneScore;
  if (timeZoneScore === 2) {
    log.matches.push("timezone_exact");
  } else if (timeZoneScore === 1) {
    log.matches.push("timezone_region");
  }

  log.score = score;
  console.log("[Match Scoring]", log);
  return score;
}

export function rankMatchCandidates<T extends MatchScoreProfile>(
  userProfile: MatchScoreProfile,
  candidates: T[],
  minScore = MIN_MATCH_SCORE,
): T[] {
  return candidates
    .map((candidate) => ({
      candidate,
      score: calculateMatchScore(userProfile, candidate),
    }))
    .filter((item) => item.score >= minScore)
    .toSorted((left, right) => right.score - left.score)
    .map((item) => item.candidate);
}
