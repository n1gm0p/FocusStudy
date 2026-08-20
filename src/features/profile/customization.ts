import type { FocusStatus, InterestBadge } from "@/generated/prisma/enums";
import { INTEREST_TAGS } from "@/config/interests";

export type ProfileCustomization = {
  status: FocusStatus | null;
  bio: string | null;
  interest: InterestBadge | null;
  telegramUsername: string | null;
  instagramUsername: string | null;
  tiktokUsername: string | null;
};

export const STATUS_LABEL: Record<FocusStatus, string> = {
  IN_FOCUS: "In focus",
  GETTING_READY: "Getting ready",
  ON_BREAK: "On break",
  QUIET_MODE: "Quiet mode",
};

/** Display labels match enum string values (already human-readable). */
export const INTEREST_LABEL: Record<InterestBadge, string> = Object.fromEntries(
  INTEREST_TAGS.map((tag) => [tag, tag]),
) as Record<InterestBadge, string>;

export const FOCUS_STATUSES = Object.keys(STATUS_LABEL) as FocusStatus[];
export const INTEREST_BADGES = [...INTEREST_TAGS] as InterestBadge[];
