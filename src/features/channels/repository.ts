import type { PetSpecies } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { safeUserSelect } from "@/lib/db/safe-user";

export type ChannelListItem = {
  id: string;
  slug: string;
  handle: string;
  name: string;
  description: string | null;
  creatorUsername: string;
  subscriberCount: number;
};

export type ChannelDetail = ChannelListItem & {
  creatorId: string;
  viewerSubscribed: boolean;
};

export type ArticleComment = {
  id: string;
  content: string;
  createdAt: string;
  authorId: string;
  authorUsername: string;
  authorAvatarUrl: string | null;
  authorPetSpecies: PetSpecies | null;
  parentId: string | null;
  upvoteCount: number;
  viewerVoted: boolean;
  replies: ArticleComment[];
};

export type FeedPost = {
  id: string;
  title: string | null;
  content: string;
  imageUrls: string[];
  createdAt: string;
  authorId: string;
  authorUsername: string;
  authorAvatarUrl: string | null;
  authorPetSpecies: PetSpecies | null;
  commentCount: number;
  viewCount: number;
  likeCount: number;
  viewerLiked: boolean;
  isFeynman: boolean;
  tags: string[];
};

export type CommentPage = {
  comments: ArticleComment[];
  nextCursor: string | null;
};

const channelListSelect = {
  id: true,
  slug: true,
  handle: true,
  name: true,
  description: true,
  creator: { select: { username: true } },
  _count: { select: { subscribers: true } },
} as const;

function toChannelListItem(row: {
  id: string;
  slug: string;
  handle: string;
  name: string;
  description: string | null;
  creator: { username: string };
  _count: { subscribers: number };
}): ChannelListItem {
  return {
    id: row.id,
    slug: row.slug,
    handle: row.handle,
    name: row.name,
    description: row.description,
    creatorUsername: row.creator.username,
    subscriberCount: row._count.subscribers,
  };
}

export async function listFollowedChannels(
  userId: string,
): Promise<ChannelListItem[]> {
  const [owned, subscribed] = await Promise.all([
    prisma.channel.findMany({
      where: { creatorId: userId },
      orderBy: { createdAt: "asc" },
      select: channelListSelect,
    }),
    prisma.channelSubscription.findMany({
      where: {
        userId,
        channel: { creatorId: { not: userId } },
      },
      orderBy: { createdAt: "desc" },
      select: { channel: { select: channelListSelect } },
    }),
  ]);

  return [
    ...owned.map(toChannelListItem),
    ...subscribed.map((row) => toChannelListItem(row.channel)),
  ];
}

export async function listDiscoverChannels(
  userId: string,
  take: number,
): Promise<ChannelListItem[]> {
  const rows = await prisma.channel.findMany({
    where: {
      creatorId: { not: userId },
      subscribers: { none: { userId } },
    },
    orderBy: [
      { subscribers: { _count: "desc" } },
      { name: "asc" },
    ],
    take,
    select: channelListSelect,
  });

  return rows.map(toChannelListItem);
}

export function findChannelByHandle(handle: string) {
  return prisma.channel.findUnique({
    where: { handle },
    select: {
      ...channelListSelect,
      creatorId: true,
    },
  });
}

export function findChannelBySlug(slug: string) {
  return prisma.channel.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      handle: true,
      name: true,
      description: true,
      creatorId: true,
      creator: { select: { username: true } },
    },
  });
}

export function findChannelById(channelId: string) {
  return prisma.channel.findUnique({
    where: { id: channelId },
    select: { id: true, slug: true, handle: true, creatorId: true },
  });
}

export async function countChannelsByCreator(
  creatorId: string,
): Promise<number> {
  return prisma.channel.count({ where: { creatorId } });
}

export async function isChannelHandleTaken(handle: string): Promise<boolean> {
  const existing = await prisma.channel.findUnique({
    where: { handle },
    select: { id: true },
  });

  return existing !== null;
}

export async function isChannelSlugTaken(slug: string): Promise<boolean> {
  const existing = await prisma.channel.findUnique({
    where: { slug },
    select: { id: true },
  });

  return existing !== null;
}

export function createChannel(data: {
  slug: string;
  handle: string;
  name: string;
  description: string | null;
  creatorId: string;
}) {
  return prisma.channel.create({
    data,
    select: { id: true, slug: true, handle: true, name: true },
  });
}

export function findChannelByCreatorId(creatorId: string) {
  return prisma.channel.findFirst({
    where: { creatorId },
    select: { handle: true, name: true },
  });
}

export async function findChannelSubscription(
  userId: string,
  channelId: string,
): Promise<{ id: string } | null> {
  return prisma.channelSubscription.findUnique({
    where: { userId_channelId: { userId, channelId } },
    select: { id: true },
  });
}

export async function toggleChannelSubscriptionRecord(
  userId: string,
  channelId: string,
): Promise<{ subscribed: boolean }> {
  const existing = await prisma.channelSubscription.findUnique({
    where: { userId_channelId: { userId, channelId } },
    select: { id: true },
  });

  if (existing) {
    await prisma.channelSubscription.delete({ where: { id: existing.id } });
    return { subscribed: false };
  }

  await prisma.channelSubscription.create({
    data: { userId, channelId },
  });

  return { subscribed: true };
}

const commentAuthorSelect = {
  ...safeUserSelect,
  pet: { select: { species: true } },
} as const;

const commentOrderBy = [
  { upvoteCount: "desc" as const },
  { createdAt: "desc" as const },
  { id: "desc" as const },
];

function commentSelect(viewerId: string) {
  return {
    id: true,
    content: true,
    createdAt: true,
    authorId: true,
    parentId: true,
    upvoteCount: true,
    author: { select: commentAuthorSelect },
    votes: {
      where: { userId: viewerId },
      select: { id: true },
      take: 1,
    },
  } as const;
}

const feedPostSelect = {
  id: true,
  title: true,
  content: true,
  imageUrls: true,
  createdAt: true,
  authorId: true,
  isFeynman: true,
  tags: true,
  author: {
    select: { ...safeUserSelect, pet: { select: { species: true } } },
  },
  _count: {
    select: {
      comments: { where: { isHidden: false } },
      views: true,
      likes: true,
    },
  },
} as const;

type CommentRow = {
  id: string;
  content: string;
  createdAt: Date;
  authorId: string;
  parentId: string | null;
  upvoteCount: number;
  author: {
    username: string;
    avatarUrl: string | null;
    pet: { species: PetSpecies } | null;
  };
  votes: { id: string }[];
};

function toArticleComment(row: CommentRow): ArticleComment {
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
    viewerVoted: row.votes.length > 0,
    replies: [],
  };
}

function toFeedPost(
  row: {
    id: string;
    title: string | null;
    content: string;
    imageUrls: string[];
    createdAt: Date;
    authorId: string;
    isFeynman: boolean;
    tags: string[];
    author: {
      username: string;
      avatarUrl: string | null;
      pet: { species: PetSpecies } | null;
    };
    likes: { id: string }[];
    _count: { comments: number; views: number; likes: number };
  },
): FeedPost {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    imageUrls: row.imageUrls,
    createdAt: row.createdAt.toISOString(),
    authorId: row.authorId,
    authorUsername: row.author.username,
    authorAvatarUrl: row.author.avatarUrl,
    authorPetSpecies: row.author.pet?.species ?? null,
    commentCount: row._count.comments,
    viewCount: row._count.views,
    likeCount: row._count.likes,
    viewerLiked: row.likes.length > 0,
    isFeynman: row.isFeynman,
    tags: row.tags,
  };
}

export async function listChannelPosts(
  channelId: string,
  viewerId: string,
): Promise<FeedPost[]> {
  const rows = await prisma.article.findMany({
    where: { channelId, isHidden: false },
    orderBy: { createdAt: "desc" },
    select: {
      ...feedPostSelect,
      likes: {
        where: { userId: viewerId },
        select: { id: true },
        take: 1,
      },
    },
  });

  return rows.map(toFeedPost);
}

export async function listFeedPostsByTag(
  tag: string,
  viewerId: string,
  take = 40,
): Promise<FeedPost[]> {
  const rows = await prisma.article.findMany({
    where: {
      isHidden: false,
      tags: { has: tag },
    },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      ...feedPostSelect,
      likes: {
        where: { userId: viewerId },
        select: { id: true },
        take: 1,
      },
    },
  });

  return rows.map(toFeedPost);
}

export async function listFeedPostsByText(
  query: string,
  viewerId: string,
  take = 40,
): Promise<FeedPost[]> {
  const rows = await prisma.article.findMany({
    where: {
      isHidden: false,
      OR: [
        { title: { contains: query, mode: "insensitive" } },
        { content: { contains: query, mode: "insensitive" } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      ...feedPostSelect,
      likes: {
        where: { userId: viewerId },
        select: { id: true },
        take: 1,
      },
    },
  });

  return rows.map(toFeedPost);
}

export async function findFeedPostById(
  articleId: string,
  viewerId: string,
): Promise<FeedPost | null> {
  const row = await prisma.article.findUnique({
    where: { id: articleId },
    select: {
      ...feedPostSelect,
      isHidden: true,
      likes: {
        where: { userId: viewerId },
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!row || row.isHidden) {
    return null;
  }

  return toFeedPost(row);
}

export async function countArticleEngagement(articleId: string): Promise<{
  channelId: string;
  likes: number;
  views: number;
  comments: number;
} | null> {
  const row = await prisma.article.findUnique({
    where: { id: articleId },
    select: {
      channelId: true,
      _count: {
        select: {
          comments: { where: { isHidden: false } },
          views: true,
          likes: true,
        },
      },
    },
  });

  if (!row) {
    return null;
  }

  return {
    channelId: row.channelId,
    likes: row._count.likes,
    views: row._count.views,
    comments: row._count.comments,
  };
}


export function findArticleById(articleId: string) {
  return prisma.article.findUnique({
    where: { id: articleId },
    select: {
      id: true,
      title: true,
      content: true,
      createdAt: true,
      authorId: true,
      channelId: true,
      author: { select: { username: true } },
      channel: {
        select: {
          slug: true,
          handle: true,
          name: true,
          creatorId: true,
        },
      },
    },
  });
}

export function deleteArticleById(id: string) {
  return prisma.article.delete({ where: { id } });
}

export function createArticle(data: {
  channelId: string;
  authorId: string;
  title?: string;
  content: string;
  isFeynman?: boolean;
  imageUrls?: string[];
  tags?: string[];
}) {
  return prisma.article.create({
    data: {
      content: data.content,
      title: data.title || undefined,
      isFeynman: data.isFeynman ?? false,
      imageUrls: data.imageUrls ?? [],
      tags: data.tags ?? [],
      channel: { connect: { id: data.channelId } },
      author: { connect: { id: data.authorId } },
    },
    select: { id: true, channelId: true },
  });
}

export function findCommentById(commentId: string) {
  return prisma.comment.findUnique({
    where: { id: commentId },
    select: {
      id: true,
      parentId: true,
      articleId: true,
      upvoteCount: true,
      article: { select: { channel: { select: { slug: true, handle: true } } } },
    },
  });
}

async function attachReplies(
  roots: ArticleComment[],
  articleId: string,
  viewerId: string,
): Promise<ArticleComment[]> {
  if (roots.length === 0) {
    return roots;
  }

  const rows = await prisma.comment.findMany({
    where: {
      articleId,
      isHidden: false,
      parentId: { in: roots.map((root) => root.id) },
    },
    orderBy: commentOrderBy,
    select: commentSelect(viewerId),
  });

  const repliesByParent = new Map<string, ArticleComment[]>();

  for (const row of rows) {
    const reply = toArticleComment(row);
    const parentId = reply.parentId;

    if (!parentId) {
      continue;
    }

    const siblings = repliesByParent.get(parentId) ?? [];
    siblings.push(reply);
    repliesByParent.set(parentId, siblings);
  }

  return roots.map((root) => ({
    ...root,
    replies: repliesByParent.get(root.id) ?? [],
  }));
}

export async function listArticleCommentsPage(data: {
  articleId: string;
  viewerId: string;
  cursor?: string;
  limit: number;
}): Promise<CommentPage> {
  const rows = await prisma.comment.findMany({
    where: {
      articleId: data.articleId,
      isHidden: false,
      parentId: null,
    },
    take: data.limit + 1,
    ...(data.cursor
      ? { skip: 1, cursor: { id: data.cursor } }
      : {}),
    orderBy: commentOrderBy,
    select: commentSelect(data.viewerId),
  });

  const hasMore = rows.length > data.limit;
  const page = hasMore ? rows.slice(0, data.limit) : rows;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;
  const comments = await attachReplies(
    page.map(toArticleComment),
    data.articleId,
    data.viewerId,
  );

  return { comments, nextCursor };
}

export function createComment(data: {
  articleId: string;
  authorId: string;
  content: string;
  parentId?: string;
}) {
  return prisma.comment.create({
    data: {
      content: data.content,
      article: { connect: { id: data.articleId } },
      author: { connect: { id: data.authorId } },
      ...(data.parentId
        ? { parent: { connect: { id: data.parentId } } }
        : {}),
    },
    select: {
      id: true,
      content: true,
      createdAt: true,
      authorId: true,
      parentId: true,
      upvoteCount: true,
      author: { select: commentAuthorSelect },
    },
  });
}

export async function toggleCommentVote(
  commentId: string,
  userId: string,
): Promise<{ voted: boolean; upvoteCount: number }> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.commentVote.findUnique({
      where: { userId_commentId: { userId, commentId } },
      select: { id: true },
    });

    if (existing) {
      await tx.commentVote.delete({ where: { id: existing.id } });
      const updated = await tx.comment.update({
        where: { id: commentId },
        data: { upvoteCount: { decrement: 1 } },
        select: { upvoteCount: true },
      });

      return { voted: false, upvoteCount: updated.upvoteCount };
    }

    await tx.commentVote.create({
      data: { userId, commentId },
    });
    const updated = await tx.comment.update({
      where: { id: commentId },
      data: { upvoteCount: { increment: 1 } },
      select: { upvoteCount: true },
    });

    return { voted: true, upvoteCount: updated.upvoteCount };
  });
}

export async function hideArticle(
  articleId: string,
): Promise<{ slug: string; handle: string } | null> {
  try {
    const row = await prisma.article.update({
      where: { id: articleId },
      data: { isHidden: true },
      select: { channel: { select: { slug: true, handle: true } } },
    });

    return { slug: row.channel.slug, handle: row.channel.handle };
  } catch {
    return null;
  }
}

export async function hideComment(
  commentId: string,
): Promise<{ slug: string; handle: string } | null> {
  try {
    const row = await prisma.comment.update({
      where: { id: commentId },
      data: { isHidden: true },
      select: {
        article: { select: { channel: { select: { slug: true, handle: true } } } },
      },
    });

    return {
      slug: row.article.channel.slug,
      handle: row.article.channel.handle,
    };
  } catch {
    return null;
  }
}

export async function createPostView(
  userId: string,
  postId: string,
): Promise<void> {
  await prisma.postView.create({
    data: {
      userId,
      postId,
    },
  });
}

export async function togglePostLike(
  userId: string,
  postId: string,
): Promise<{ liked: boolean }> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.postLike.findUnique({
      where: { postId_userId: { postId, userId } },
      select: { id: true },
    });

    if (existing) {
      await tx.postLike.delete({ where: { id: existing.id } });
      return { liked: false };
    }

    await tx.postLike.create({
      data: { postId, userId },
    });

    return { liked: true };
  });
}

export function deleteChannelById(channelId: string) {
  return prisma.channel.delete({ where: { id: channelId } });
}
