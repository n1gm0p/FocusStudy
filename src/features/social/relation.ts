import {
  countFollowers,
  countFollowing,
  countFriends,
  findFriendshipBetween,
  isFollowing,
} from "@/features/social/repository";

export type FriendshipViewerState =
  | "none"
  | "outgoing_pending"
  | "incoming_pending"
  | "friends";

export type SocialCounts = {
  followers: number;
  following: number;
  friends: number;
};

export type ViewerSocialRelation = {
  isFollowing: boolean;
  friendship: FriendshipViewerState;
};

export async function getSocialCounts(userId: string): Promise<SocialCounts> {
  const [followers, following, friends] = await Promise.all([
    countFollowers(userId),
    countFollowing(userId),
    countFriends(userId),
  ]);

  return { followers, following, friends };
}

export async function getViewerSocialRelation(
  viewerId: string,
  profileUserId: string,
): Promise<ViewerSocialRelation> {
  if (viewerId === profileUserId) {
    return { isFollowing: false, friendship: "none" };
  }

  const [following, friendship] = await Promise.all([
    isFollowing(viewerId, profileUserId),
    findFriendshipBetween(viewerId, profileUserId),
  ]);

  let friendshipState: FriendshipViewerState = "none";

  if (friendship?.status === "ACCEPTED") {
    friendshipState = "friends";
  } else if (friendship?.status === "PENDING") {
    if (friendship.user1Id === viewerId) {
      friendshipState = "outgoing_pending";
    } else if (friendship.user2Id === viewerId) {
      friendshipState = "incoming_pending";
    }
  }

  return { isFollowing: following, friendship: friendshipState };
}
