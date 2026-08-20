import { findChannelByCreatorId } from "@/features/channels/repository";
import { computeFocusAnalytics } from "@/features/focus/analytics";
import { getFocusOverview } from "@/features/focus/overview";
import {
  isUserFocusingNow,
  listCompletedFocusAnalyticsSessions,
} from "@/features/focus/repository";
import { getPetProgress } from "@/features/pet/progress";
import { getPet } from "@/features/pet/repository";
import {
  getSocialCounts,
  getViewerSocialRelation,
  type SocialCounts,
  type ViewerSocialRelation,
} from "@/features/social/relation";
import type { PetSpecies } from "@/generated/prisma/enums";

import type { ProfileCustomization } from "./customization";
import { findPublicUserByUsername } from "./repository";

export type PublicProfilePet = {
  name: string;
  species: PetSpecies;
  level: number;
};

export type PublicProfileChannel = {
  handle: string;
  name: string;
};

export type PublicProfile = {
  username: string;
  warnings: number;
  avatarUrl: string | null;
  pet: PublicProfilePet | null;
  channel: PublicProfileChannel | null;
  streakDays: number;
  totalFocusSec: number;
  weekFocusSec: number;
  totalSessions: number;
  /** Completed FOCUS instants (UTC ISO) for client-side day bucketing. */
  activitySessions: { startedAt: string; elapsedSec: number }[];
  focusingNow: boolean;
  counts: SocialCounts;
  isOwnProfile: boolean;
  viewerRelation: ViewerSocialRelation | null;
  customization: ProfileCustomization;
};

/** Assemble a public profile from existing User / FocusSession / Pet data. */
export async function getPublicProfile(
  username: string,
  options: {
    now?: Date;
    viewerId?: string | null;
    timeZone?: string;
  } = {},
): Promise<PublicProfile | null> {
  const now = options.now ?? new Date();
  const timeZone = options.timeZone ?? "UTC";
  const normalized = username.trim().toLowerCase();

  if (!normalized) {
    return null;
  }

  const user = await findPublicUserByUsername(normalized);

  if (!user) {
    return null;
  }

  const isOwnProfile = options.viewerId === user.id;

  const [pet, sessions, overview, focusingNow, counts, viewerRelation, channel] =
    await Promise.all([
      getPet(user.id),
      listCompletedFocusAnalyticsSessions(user.id),
      getFocusOverview(user.id, now, timeZone),
      isUserFocusingNow(user.id, now),
      getSocialCounts(user.id),
      options.viewerId && !isOwnProfile
        ? getViewerSocialRelation(options.viewerId, user.id)
        : Promise.resolve(null),
      findChannelByCreatorId(user.id),
    ]);

  const analytics = computeFocusAnalytics(sessions, now, timeZone);

  return {
    username: user.username,
    warnings: user.warnings,
    avatarUrl: user.avatarUrl,
    pet: pet
      ? {
          name: pet.name,
          species: pet.species,
          level: getPetProgress(pet.experience).level,
        }
      : null,
    channel,
    streakDays: overview.streakDays,
    totalFocusSec: analytics.totalSec,
    weekFocusSec: analytics.weekSec,
    totalSessions: analytics.totalSessions,
    activitySessions: sessions.map((session) => ({
      startedAt: session.startedAt.toISOString(),
      elapsedSec: session.elapsedSec,
    })),
    focusingNow,
    counts,
    isOwnProfile,
    viewerRelation,
    customization: {
      status: user.status,
      bio: user.bio,
      interest: user.interest,
      telegramUsername: user.telegramUsername,
      instagramUsername: user.instagramUsername,
      tiktokUsername: user.tiktokUsername,
    },
  };
}
