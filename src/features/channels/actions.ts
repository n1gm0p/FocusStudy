"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { sumCompletedFocusSecSince } from "@/features/focus/repository";
import {
  CHANNEL_CREATOR_FOCUS_MINUTES,
  FOCUS_POW_SINCE,
  focusMinutesFromSec,
  MAX_CHANNELS_PER_USER,
  SECURITY_VIOLATION_POW,
} from "@/features/rooms/trust";
import { isUsernameTaken } from "@/features/auth/repository";
import { isAdminEmail } from "@/lib/auth/admin";
import { getSessionUser, requireUser } from "@/lib/auth/session";


import {
  signalChannelInvalidate,
  signalFeed,
} from "@/lib/realtime/signal-user";

import {
  countArticleEngagement,
  countChannelsByCreator,
  createArticle as insertArticle,
  createChannel as insertChannel,
  deleteArticleById,
  deleteChannelById,
  createComment,
  createPostView,
  findArticleById,
  findChannelById,
  findCommentById,
  findFeedPostById,
  hideArticle,
  hideComment,
  isChannelHandleTaken,
  isChannelSlugTaken,
  listArticleCommentsPage,
  listDiscoverChannels,
  listFollowedChannels,
  toggleChannelSubscriptionRecord,
  toggleCommentVote,
  togglePostLike as togglePostLikeRecord,
  type ArticleComment,
  type ChannelListItem,
} from "./repository";
import {
  articleIdSchema,
  channelHref,
  channelIdSchema,
  createChannelSchema,
  createPostSchema,
  COMMENT_PAGE_SIZE,
  DISCOVER_CHANNEL_LIMIT,
  getPostCommentsSchema,
  moderateContentSchema,
  postCommentSchema,
  replyToCommentSchema,
  voteCommentSchema,
} from "./schema";

function toFeedCommentSignal(comment: ArticleComment) {
  return {
    id: comment.id,
    content: comment.content,
    createdAt: comment.createdAt,
    authorId: comment.authorId,
    authorUsername: comment.authorUsername,
    authorAvatarUrl: comment.authorAvatarUrl,
    authorPetSpecies: comment.authorPetSpecies,
    parentId: comment.parentId,
    upvoteCount: comment.upvoteCount,
  };
}

function revalidateChannelFeed(handle: string): void {
  revalidatePath("/channels");
  revalidatePath("/c/[handle]", "page");
  revalidatePath(channelHref(handle));
}

export type ChannelActionResult = {
  ok: boolean;
  error?: string;
  slug?: string;
  handle?: string;
  articleId?: string;
};

export type PostCommentResult = {
  ok: boolean;
  error?: string;
  comment?: ArticleComment;
};

export type VoteCommentResult = {
  ok: boolean;
  error?: string;
  voted?: boolean;
  upvoteCount?: number;
};

function toCommentDto(
  row: {
    id: string;
    content: string;
    createdAt: Date;
    authorId: string;
    parentId: string | null;
    upvoteCount: number;
    author: {
      username: string;
      pet: { species: ArticleComment["authorPetSpecies"] } | null;
      avatarUrl: string | null;
    };
  },
  viewerVoted = false,
): ArticleComment {
  return {
    id: row.id,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
    authorId: row.authorId,
    authorUsername: row.author.username,
    authorAvatarUrl: row.author.avatarUrl,
    authorPetSpecies: row.author.pet?.species ?? null,
    parentId: row.parentId,
    upvoteCount: row.upvoteCount,
    viewerVoted,
    replies: [],
  };
}

/** Trusted creators (≥ 48h focus) may create exactly one channel. */
export async function createChannel(
  data: unknown,
): Promise<ChannelActionResult> {
  const user = await requireUser();
  const parsed = createChannelSchema.safeParse(data);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid channel details",
    };
  }

  // Never trust client-supplied focus hours — recompute PoW from Postgres.
  const totalFocusSec = await sumCompletedFocusSecSince(
    user.id,
    FOCUS_POW_SINCE,
  );
  const userFocusMinutes = focusMinutesFromSec(totalFocusSec);

  if (userFocusMinutes < CHANNEL_CREATOR_FOCUS_MINUTES) {
    throw new Error(SECURITY_VIOLATION_POW);
  }

  const owned = await countChannelsByCreator(user.id);

  if (owned >= MAX_CHANNELS_PER_USER) {
    return {
      ok: false,
      error: "You can create only one channel",
    };
  }

  const handle = parsed.data.handle;
  const [handleTaken, slugTaken, usernameTaken] = await Promise.all([
    isChannelHandleTaken(handle),
    isChannelSlugTaken(handle),
    isUsernameTaken(handle),
  ]);

  if (usernameTaken) {
    return {
      ok: false,
      error: "This handle is already registered as a username.",
    };
  }

  if (handleTaken || slugTaken) {
    return { ok: false, error: "This handle is taken" };
  }

  const channel = await insertChannel({
    slug: handle,
    handle,
    name: parsed.data.name,
    description: parsed.data.description,
    creatorId: user.id,
  });

  revalidateChannelFeed(channel.handle);

  return { ok: true, slug: channel.handle, handle: channel.handle };
}

export async function getUserChannels(): Promise<ChannelListItem[]> {
  const user = await requireUser();
  return listFollowedChannels(user.id);
}

export async function getDiscoverChannels(): Promise<ChannelListItem[]> {
  const user = await requireUser();
  return listDiscoverChannels(user.id, DISCOVER_CHANNEL_LIMIT);
}

export async function toggleChannelSubscription(
  channelId: string,
): Promise<{ ok: boolean; subscribed?: boolean; error?: string }> {
  const parsed = channelIdSchema.safeParse(channelId);

  if (!parsed.success) {
    return { ok: false, error: "Invalid channel" };
  }

  const user = await requireUser();
  const channel = await findChannelById(parsed.data);

  if (!channel) {
    return { ok: false, error: "Channel not found" };
  }

  if (channel.creatorId === user.id) {
    return { ok: false, error: "You own this channel" };
  }

  const result = await toggleChannelSubscriptionRecord(user.id, channel.id);
  revalidateChannelFeed(channel.handle);

  return { ok: true, subscribed: result.subscribed };
}

export async function createPost(
  data: unknown,
): Promise<ChannelActionResult> {
  const user = await requireUser();
  const parsed = createPostSchema.safeParse(data);

  if (!parsed.success) {
    return { ok: false, error: "Invalid post" };
  }

  const channel = await findChannelById(parsed.data.channelId);

  if (!channel) {
    return { ok: false, error: "Channel not found" };
  }

  if (user.id !== channel.creatorId) {
    return { ok: false, error: "Only the channel owner can post" };
  }

  const article = await insertArticle({
    channelId: channel.id,
    authorId: user.id,
    title: parsed.data.title || undefined,
    content: parsed.data.content,
    isFeynman: parsed.data.isFeynman ?? false,
    imageUrls: parsed.data.imageUrls,
    tags: parsed.data.tags,
  });

  const post = await findFeedPostById(article.id, user.id);

  if (post) {
    void signalFeed({
      event: "feed:new_post",
      channelId: channel.id,
      post,
    });
  }

  revalidateChannelFeed(channel.handle);

  return { ok: true, slug: channel.handle, handle: channel.handle, articleId: article.id };
}

export async function getPostComments(
  postId: string,
  cursor?: string,
  limit: number = COMMENT_PAGE_SIZE,
): Promise<
  | { ok: true; comments: ArticleComment[]; nextCursor: string | null }
  | { ok: false; error: string }
> {
  const user = await requireUser();
  const parsed = getPostCommentsSchema.safeParse({
    postId,
    limit,
    ...(cursor ? { cursor } : {}),
  });

  if (!parsed.success) {
    return { ok: false, error: "Invalid comments request" };
  }

  const article = await findArticleById(parsed.data.postId);

  if (!article) {
    return { ok: false, error: "Post not found" };
  }

  const page = await listArticleCommentsPage({
    articleId: article.id,
    viewerId: user.id,
    cursor: parsed.data.cursor,
    limit: parsed.data.limit ?? COMMENT_PAGE_SIZE,
  });

  return { ok: true, comments: page.comments, nextCursor: page.nextCursor };
}

export async function postComment(
  articleId: string,
  content: string,
): Promise<PostCommentResult> {
  const user = await requireUser();
  const parsed = postCommentSchema.safeParse({ articleId, content });

  if (!parsed.success) {
    return { ok: false, error: "Invalid comment" };
  }

  const article = await findArticleById(parsed.data.articleId);

  if (!article) {
    return { ok: false, error: "Post not found" };
  }

  const row = await createComment({
    articleId: article.id,
    authorId: user.id,
    content: parsed.data.content,
  });

  const comment = toCommentDto(row);
  const metrics = await countArticleEngagement(article.id);

  if (metrics) {
    void signalFeed({
      event: "feed:new_comment",
      channelId: metrics.channelId,
      postId: article.id,
      commentsCount: metrics.comments,
      newComment: toFeedCommentSignal(comment),
    });
  }

  revalidateChannelFeed(article.channel.handle);

  return {
    ok: true,
    comment,
  };
}

export async function replyToComment(
  parentId: string,
  content: string,
): Promise<PostCommentResult> {
  const user = await requireUser();
  const parsed = replyToCommentSchema.safeParse({ parentId, content });

  if (!parsed.success) {
    return { ok: false, error: "Invalid comment" };
  }

  const parent = await findCommentById(parsed.data.parentId);

  if (!parent) {
    return { ok: false, error: "Comment not found" };
  }

  const rootId = parent.parentId ?? parent.id;
  const row = await createComment({
    articleId: parent.articleId,
    authorId: user.id,
    content: parsed.data.content,
    parentId: rootId,
  });

  const comment = toCommentDto(row);
  const metrics = await countArticleEngagement(parent.articleId);

  if (metrics) {
    void signalFeed({
      event: "feed:new_comment",
      channelId: metrics.channelId,
      postId: parent.articleId,
      commentsCount: metrics.comments,
      newComment: toFeedCommentSignal(comment),
    });
  }

  revalidateChannelFeed(parent.article.channel.handle);

  return {
    ok: true,
    comment,
  };
}

export async function voteComment(
  commentId: string,
): Promise<VoteCommentResult> {
  const user = await requireUser();
  const parsed = voteCommentSchema.safeParse({ commentId });

  if (!parsed.success) {
    return { ok: false, error: "Invalid vote" };
  }

  const comment = await findCommentById(parsed.data.commentId);

  if (!comment) {
    return { ok: false, error: "Comment not found" };
  }

  const result = await toggleCommentVote(comment.id, user.id);
  revalidateChannelFeed(comment.article.channel.handle);

  return {
    ok: true,
    voted: result.voted,
    upvoteCount: result.upvoteCount,
  };
}

export async function moderateContent(
  type: "post" | "comment",
  id: string,
): Promise<ChannelActionResult> {
  const user = await requireUser();

  if (!isAdminEmail(user.email)) {
    return { ok: false, error: "Forbidden" };
  }

  const parsed = moderateContentSchema.safeParse({ type, id });

  if (!parsed.success) {
    return { ok: false, error: "Invalid content" };
  }

  const hidden =
    parsed.data.type === "post"
      ? await hideArticle(parsed.data.id)
      : await hideComment(parsed.data.id);

  if (!hidden) {
    return { ok: false, error: "Not found" };
  }

  revalidateChannelFeed(hidden.handle);

  return { ok: true, slug: hidden.handle, handle: hidden.handle };
}

/** Quiet unique view — duplicate (P2002) is ignored, no revalidate. */
export async function recordPostView(postId: string): Promise<void> {
  const parsed = articleIdSchema.safeParse(postId);

  if (!parsed.success) {
    return;
  }

  const user = await getSessionUser();

  if (!user) {
    return;
  }

  try {
    await createPostView(user.id, parsed.data);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return;
    }

    return;
  }

  const metrics = await countArticleEngagement(parsed.data);

  if (metrics) {
    void signalFeed({
      event: "feed:update_metrics",
      channelId: metrics.channelId,
      postId: parsed.data,
      viewsCount: metrics.views,
    });
  }
}

export async function deletePostAction(
  postId: string,
): Promise<ChannelActionResult> {
  const user = await requireUser();
  const parsed = articleIdSchema.safeParse(postId);

  if (!parsed.success) {
    return { ok: false, error: "Invalid post" };
  }

  const post = await findArticleById(parsed.data);

  if (!post) {
    return { ok: false, error: "Post not found" };
  }

  const isAuthor = post.authorId === user.id;
  const isChannelOwner = post.channel.creatorId === user.id;

  if (!isAuthor && !isChannelOwner) {
    throw new Error("Unauthorized");
  }

  await deleteArticleById(post.id);
  revalidateChannelFeed(post.channel.handle);
  void signalChannelInvalidate(post.channelId);

  return { ok: true, slug: post.channel.handle, handle: post.channel.handle };
}

export async function togglePostLike(
  postId: string,
): Promise<{ ok: boolean; liked?: boolean; error?: string }> {
  const parsed = articleIdSchema.safeParse(postId);

  if (!parsed.success) {
    return { ok: false, error: "Invalid post" };
  }

  const user = await requireUser();
  const article = await findArticleById(parsed.data);

  if (!article) {
    return { ok: false, error: "Post not found" };
  }

  const result = await togglePostLikeRecord(user.id, parsed.data);
  const metrics = await countArticleEngagement(article.id);

  if (metrics) {
    void signalFeed({
      event: "feed:update_metrics",
      channelId: metrics.channelId,
      postId: article.id,
      likesCount: metrics.likes,
    });
  }

  revalidateChannelFeed(article.channel.handle);

  return { ok: true, liked: result.liked };
}

export async function deleteChannel(channelId: string): Promise<void> {
  const user = await requireUser();
  const parsed = channelIdSchema.safeParse(channelId);

  if (!parsed.success) {
    throw new Error("Invalid channel");
  }

  const channel = await findChannelById(parsed.data);

  if (!channel) {
    throw new Error("Channel not found");
  }

  if (user.id !== channel.creatorId) {
    throw new Error("Unauthorized");
  }

  await deleteChannelById(channel.id);
  revalidatePath("/channels");
  redirect("/channels");
}
