import {
  countChannelsByCreator,
  findChannelByHandle,
  findChannelSubscription,
  listChannelPosts,
  listDiscoverChannels,
  listFollowedChannels,
  type ArticleComment,
  type ChannelDetail,
  type ChannelListItem,
  type FeedPost,
} from "./repository";
import { DISCOVER_CHANNEL_LIMIT } from "./schema";

export type { ArticleComment, ChannelDetail, ChannelListItem, FeedPost };

export async function getUserChannels(
  userId: string,
): Promise<ChannelListItem[]> {
  return listFollowedChannels(userId);
}

export async function getDiscoverChannels(
  userId: string,
): Promise<ChannelListItem[]> {
  return listDiscoverChannels(userId, DISCOVER_CHANNEL_LIMIT);
}

export async function getChannelsPage(userId: string): Promise<{
  following: ChannelListItem[];
  discover: ChannelListItem[];
  ownedCount: number;
}> {
  const [following, discover, ownedCount] = await Promise.all([
    getUserChannels(userId),
    getDiscoverChannels(userId),
    countChannelsByCreator(userId),
  ]);

  return { following, discover, ownedCount };
}

export async function getChannelPage(
  handle: string,
  viewerId: string,
): Promise<(ChannelDetail & { posts: FeedPost[] }) | null> {
  const normalized = handle.trim().toLowerCase();

  if (!normalized) {
    return null;
  }

  const channel = await findChannelByHandle(normalized);

  if (!channel) {
    return null;
  }

  const [posts, subscription] = await Promise.all([
    listChannelPosts(channel.id, viewerId),
    viewerId
      ? findChannelSubscription(viewerId, channel.id)
      : Promise.resolve(null),
  ]);

  return {
    id: channel.id,
    slug: channel.slug,
    handle: channel.handle,
    name: channel.name,
    description: channel.description,
    creatorId: channel.creatorId,
    creatorUsername: channel.creator.username,
    subscriberCount: channel._count.subscribers,
    viewerSubscribed: subscription !== null,
    posts,
  };
}
