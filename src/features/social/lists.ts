import {
  listFollowers,
  listFollowing,
  listFriends,
  type SocialListPerson,
} from "@/features/social/repository";
import { findPublicUserByUsername } from "@/features/profile/repository";

export type SocialListKind = "followers" | "following" | "friends";

export const SOCIAL_LIST_LABEL: Record<SocialListKind, string> = {
  followers: "Followers",
  following: "Following",
  friends: "Friends",
};

export function isSocialListKind(value: string): value is SocialListKind {
  return value === "followers" || value === "following" || value === "friends";
}

export async function getProfileSocialList(
  username: string,
  kind: SocialListKind,
): Promise<{
  username: string;
  kind: SocialListKind;
  people: SocialListPerson[];
} | null> {
  const user = await findPublicUserByUsername(username.trim().toLowerCase());

  if (!user) {
    return null;
  }

  const people =
    kind === "followers"
      ? await listFollowers(user.id)
      : kind === "following"
        ? await listFollowing(user.id)
        : await listFriends(user.id);

  return {
    username: user.username,
    kind,
    people,
  };
}
