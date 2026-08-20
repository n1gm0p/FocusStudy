/**
 * Shared Socket.IO contracts for Focus Space realtime.
 * Used by the standalone realtime process and the Next.js client helper.
 */

export const REALTIME_DEFAULT_PORT = 3001;

/** Socket.IO room name for a focus room (PostgreSQL Room.id). */
export function socketRoomName(roomId: string): string {
  return `room:${roomId}`;
}

/** Socket.IO room name for a channel feed (PostgreSQL Channel.id). */
export function socketChannelName(channelId: string): string {
  return `channel_${channelId}`;
}

/** Socket.IO room name for a user's private inbox (PostgreSQL User.id). */
export function socketUserName(userId: string): string {
  return `user_${userId}`;
}

export const USER_SIGNAL_EVENTS = [
  "notification:new",
  "friend_request:updated",
  "report:new",
  "match:success",
  "squad:partner_started_focus",
  "squad:disbanded",
] as const;

export type UserSignalEvent = (typeof USER_SIGNAL_EVENTS)[number];

export type MatchSuccessPayload = {
  squadId: string;
  slug: string;
};

export type PartnerStartedFocusPayload = {
  partnerName: string;
};

export type UserSignalPayload = MatchSuccessPayload | PartnerStartedFocusPayload;

export function isUserSignalEvent(value: string): value is UserSignalEvent {
  return (USER_SIGNAL_EVENTS as readonly string[]).includes(value);
}

export type RealtimeUser = {
  id: string;
  username: string;
};

export type PresenceStatus = "IDLE" | "FOCUSING";

export type PresenceMember = {
  userId: string;
  username: string;
  status: PresenceStatus;
};

export type RoomMessageAuthor = {
  id: string;
  username: string;
  avatarUrl: string | null;
};

export type RoomMessageReply = {
  id: string;
  content: string;
  senderId: string;
  senderUsername: string;
  senderAvatarUrl: string | null;
};

export type RoomNewMessagePayload = {
  id: string;
  roomId: string;
  content: string;
  createdAt: string;
  senderId: string;
  senderUsername: string;
  senderAvatarUrl: string | null;
  author: RoomMessageAuthor;
  replyTo: RoomMessageReply | null;
};

/** Client → server */
export type ClientToServerEvents = {
  "room:join": (
    payload: { roomId: string },
    ack?: (result: RoomJoinAck) => void,
  ) => void;
  "room:leave": (
    payload: { roomId: string },
    ack?: (result: RoomLeaveAck) => void,
  ) => void;
  "channel:join": (
    channelId: string,
    ack?: (result: ChannelJoinAck) => void,
  ) => void;
  "channel:leave": (
    channelId: string,
    ack?: (result: ChannelLeaveAck) => void,
  ) => void;
  "channel:invalidate": (channelId: string) => void;
  "squad:invalidate": (roomId: string) => void;
  "user:signal": (payload: {
    targetUserId: string;
    event: UserSignalEvent;
  }) => void;
};

/** Server → client */
export type ServerToClientEvents = {
  "room:joined": (payload: { roomId: string; members: PresenceMember[] }) => void;
  "room:left": (payload: { roomId: string }) => void;
  "room:presence": (payload: {
    roomId: string;
    members: PresenceMember[];
  }) => void;
  "room:new_message": (payload: RoomNewMessagePayload) => void;
  "channel:invalidated": (channelId: string) => void;
  "squad:invalidated": (roomId: string) => void;
  "notification:new": () => void;
  "friend_request:updated": () => void;
  "report:new": () => void;
  "match:success": (payload: MatchSuccessPayload) => void;
  "squad:partner_started_focus": (payload: PartnerStartedFocusPayload) => void;
  "squad:disbanded": () => void;
  "feed:new_post": (payload: FeedNewPostPayload) => void;
  "feed:update_metrics": (payload: FeedUpdateMetricsPayload) => void;
  "feed:new_comment": (payload: FeedNewCommentPayload) => void;
};

export type RoomJoinAck =
  | { ok: true; roomId: string; members: PresenceMember[] }
  | { ok: false; error: string };

export type RoomLeaveAck =
  | { ok: true; roomId: string }
  | { ok: false; error: string };

export type ChannelJoinAck =
  | { ok: true; channelId: string }
  | { ok: false; error: string };

export type ChannelLeaveAck =
  | { ok: true; channelId: string }
  | { ok: false; error: string };

export const FEED_SIGNAL_EVENTS = [
  "feed:new_post",
  "feed:update_metrics",
  "feed:new_comment",
] as const;

export type FeedSignalEvent = (typeof FEED_SIGNAL_EVENTS)[number];

export function isFeedSignalEvent(value: string): value is FeedSignalEvent {
  return (FEED_SIGNAL_EVENTS as readonly string[]).includes(value);
}

/** Serializable feed post for Socket.IO (same shape as `FeedPost`). */
export type FeedPostPayload = {
  id: string;
  title: string | null;
  content: string;
  imageUrls: string[];
  createdAt: string;
  authorId: string;
  authorUsername: string;
  authorAvatarUrl: string | null;
  authorPetSpecies: string | null;
  commentCount: number;
  viewCount: number;
  likeCount: number;
  viewerLiked: boolean;
  isFeynman: boolean;
  tags: string[];
};

export type FeedCommentPayload = {
  id: string;
  content: string;
  createdAt: string;
  authorId: string;
  authorUsername: string;
  authorAvatarUrl: string | null;
  authorPetSpecies: string | null;
  parentId: string | null;
  upvoteCount: number;
};

export type FeedNewPostPayload = {
  channelId: string;
  post: FeedPostPayload;
};

export type FeedUpdateMetricsPayload = {
  channelId: string;
  postId: string;
  likesCount?: number;
  viewsCount?: number;
};

export type FeedNewCommentPayload = {
  channelId: string;
  postId: string;
  commentsCount: number;
  newComment: FeedCommentPayload;
};

export type FeedSignalBody =
  | ({ event: "feed:new_post" } & FeedNewPostPayload)
  | ({ event: "feed:update_metrics" } & FeedUpdateMetricsPayload)
  | ({ event: "feed:new_comment" } & FeedNewCommentPayload);

export type InterServerEvents = Record<string, never>;

export type SocketData = {
  user: RealtimeUser;
};
