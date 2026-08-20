import { getFocusOverview } from "@/features/focus/overview";
import { readClientTimeZone } from "@/features/focus/read-timezone";
import { getPetProgress } from "@/features/pet/progress";
import {
  findMembershipForUser,
} from "@/features/squads/repository";
import { SQUAD_ELIGIBILITY_ERROR } from "@/features/squads/schema";
import { verifySquadEligibility } from "@/features/squads/eligibility";

import { MATCH_CANDIDATE_POOL, MATCH_DECK_SIZE, STUDY_LEVELS, type StudyLevel } from "./schema";
import {
  findMatchProfile,
  findUserTagSources,
  listUnswipedProfiles,
  type MatchCandidateRow,
} from "./repository";
import { calculateMatchScore, rankMatchCandidates } from "./score";
import { isMatchTag, tagsFromProfile, type MatchTag } from "./tags";

export type MatchCandidate = {
  userId: string;
  username: string;
  avatarUrl: string | null;
  tags: string[];
  age: number | null;
  studyLevel: string | null;
  dailyGoalHours: number | null;
  bio: string | null;
  hasLikedYou: boolean;
  petName: string | null;
  petSpecies: MatchCandidateRow["petSpecies"];
  petLevel: number;
  streakDays: number;
};

export type MatchProfileDraft = {
  age: number | null;
  studyLevel: StudyLevel | null;
  dailyGoalHours: number | null;
  tags: MatchTag[];
  bio: string | null;
};

export type MatchPage =
  | { status: "locked" }
  | { status: "in-squad"; slug: string; name: string }
  | { status: "setup"; draft: MatchProfileDraft }
  | { status: "ready"; candidates: MatchCandidate[]; profile: MatchProfileDraft };

function asStudyLevel(value: string | null): StudyLevel | null {
  if (value && (STUDY_LEVELS as readonly string[]).includes(value)) {
    return value as StudyLevel;
  }

  return null;
}

function rankMatchCandidatesWithFallback(
  profile: {
    tags: string[];
    studyLevel: string | null;
    dailyGoalHours: number | null;
    timezone: string | null;
  },
  rows: MatchCandidateRow[],
): MatchCandidateRow[] {
  const ranked = rankMatchCandidates(profile, rows).slice(0, MATCH_DECK_SIZE);

  if (ranked.length >= 3) {
    return ranked;
  }

  return rows
    .map((row) => ({
      row,
      score: calculateMatchScore(profile, row),
    }))
    .toSorted((left, right) => right.score - left.score)
    .slice(0, MATCH_DECK_SIZE)
    .map((item) => item.row);
}

export async function getMatchPage(userId: string): Promise<MatchPage> {
  try {
    await verifySquadEligibility(userId);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === SQUAD_ELIGIBILITY_ERROR
    ) {
      return { status: "locked" };
    }

    throw error;
  }

  const membership = await findMembershipForUser(userId);

  if (membership) {
    return {
      status: "in-squad",
      slug: membership.room.slug,
      name: membership.room.name,
    };
  }

  const [profile, sources] = await Promise.all([
    findMatchProfile(userId),
    findUserTagSources(userId),
  ]);

  if (!profile?.isSetupComplete) {
    const suggested = tagsFromProfile(
      sources?.goal ?? null,
      sources?.interest ?? null,
    );
    const savedTags = (profile?.tags ?? []).filter(isMatchTag);

    return {
      status: "setup",
      draft: {
        age: profile?.age ?? null,
        studyLevel: asStudyLevel(profile?.studyLevel ?? null),
        dailyGoalHours: profile?.dailyGoalHours ?? null,
        tags: savedTags.length > 0 ? savedTags : suggested,
        bio: profile?.bio ?? null,
      },
    };
  }

  const timeZone = await readClientTimeZone();
  const now = new Date();
  const rows = await listUnswipedProfiles(userId, MATCH_CANDIDATE_POOL);
  const scoringProfile = {
    tags: profile.tags,
    studyLevel: profile.studyLevel,
    dailyGoalHours: profile.dailyGoalHours,
    timezone: profile.timezone ?? timeZone,
  };
  const ranked = rankMatchCandidatesWithFallback(scoringProfile, rows);

  const candidates = await Promise.all(
    ranked.map(async (row) => {
      const overview = await getFocusOverview(row.userId, now, timeZone);

      return {
        userId: row.userId,
        username: row.username,
        avatarUrl: row.avatarUrl,
        tags: row.tags,
        age: row.age,
        studyLevel: row.studyLevel,
        dailyGoalHours: row.dailyGoalHours,
        bio: row.bio,
        hasLikedYou: row.hasLikedYou,
        petName: row.petName,
        petSpecies: row.petSpecies,
        petLevel: getPetProgress(row.experience).level,
        streakDays: overview.streakDays,
      };
    }),
  );

  return {
    status: "ready",
    candidates,
    profile: {
      age: profile.age,
      studyLevel: asStudyLevel(profile.studyLevel),
      dailyGoalHours: profile.dailyGoalHours,
      tags: profile.tags.filter(isMatchTag),
      bio: profile.bio,
    },
  };
}
