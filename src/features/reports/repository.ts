import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";

export type PendingReport = {
  id: string;
  reason: string;
  createdAt: string;
  reporterUsername: string;
  reportedUserId: string;
  reportedUsername: string;
  reportedWarnings: number;
  articleId: string | null;
  commentId: string | null;
  kind: "post" | "comment" | "profile";
  content: string;
  contentHidden: boolean;
};

export async function createReport(data: {
  reporterId: string;
  reportedUserId: string;
  reason: string;
  articleId?: string;
  commentId?: string;
}) {
  return prisma.report.create({
    data: {
      reporterId: data.reporterId,
      reportedUserId: data.reportedUserId,
      reason: data.reason,
      articleId: data.articleId,
      commentId: data.commentId,
    },
    select: { id: true },
  });
}

export async function findVisibleArticleAuthor(articleId: string) {
  return prisma.article.findFirst({
    where: { id: articleId, isHidden: false },
    select: { id: true, authorId: true },
  });
}

export async function findVisibleCommentAuthor(commentId: string) {
  return prisma.comment.findFirst({
    where: { id: commentId, isHidden: false },
    select: { id: true, authorId: true },
  });
}

export async function findReportableUserByUsername(username: string) {
  const normalized = username.trim().toLowerCase();

  if (!normalized) {
    return null;
  }

  return prisma.user.findUnique({
    where: { username: normalized },
    select: { id: true },
  });
}

export async function findVisibleChannelCreator(channelId: string) {
  return prisma.channel.findUnique({
    where: { id: channelId },
    select: { id: true, creatorId: true },
  });
}

export async function hasPendingReport(data: {
  reporterId: string;
  articleId?: string;
  commentId?: string;
  reportedUserId?: string;
}): Promise<boolean> {
  const target =
    data.articleId !== undefined
      ? { articleId: data.articleId }
      : data.commentId !== undefined
        ? { commentId: data.commentId }
        : {
            reportedUserId: data.reportedUserId,
            articleId: null,
            commentId: null,
          };

  const existing = await prisma.report.findFirst({
    where: {
      reporterId: data.reporterId,
      status: "PENDING",
      ...target,
    },
    select: { id: true },
  });

  return existing !== null;
}

export async function listPendingReports(): Promise<PendingReport[]> {
  const rows = await prisma.report.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      reason: true,
      createdAt: true,
      articleId: true,
      commentId: true,
      comment: {
        select: {
          id: true,
          content: true,
          isHidden: true,
        },
      },
      article: {
        select: {
          id: true,
          title: true,
          content: true,
          isHidden: true,
        },
      },
      reporter: { select: { username: true } },
      reportedUser: {
        select: { id: true, username: true, warnings: true },
      },
    },
  });

  return rows.map((row) => {
    const isComment = row.commentId !== null && row.comment !== null;
    const isProfile = row.articleId === null && row.commentId === null;
    const title = row.article?.title?.trim();
    const body = isComment
      ? (row.comment?.content ?? "")
      : (row.article?.content ?? "");
    const content = isProfile
      ? `@${row.reportedUser.username}`
      : !isComment && title
        ? `${title}\n${body}`
        : body;

    return {
      id: row.id,
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
      reporterUsername: row.reporter.username,
      reportedUserId: row.reportedUser.id,
      reportedUsername: row.reportedUser.username,
      reportedWarnings: row.reportedUser.warnings,
      articleId: row.article?.id ?? null,
      commentId: row.comment?.id ?? null,
      kind: isComment ? "comment" : isProfile ? "profile" : "post",
      content,
      contentHidden: isComment
        ? (row.comment?.isHidden ?? false)
        : isProfile
          ? false
          : (row.article?.isHidden ?? false),
    };
  });
}

export async function findReportById(reportId: string) {
  return prisma.report.findUnique({
    where: { id: reportId },
    select: {
      id: true,
      status: true,
      articleId: true,
      commentId: true,
      reportedUserId: true,
    },
  });
}

export async function setReportStatus(
  reportId: string,
  status: "RESOLVED" | "REJECTED",
) {
  return prisma.report.update({
    where: { id: reportId },
    data: { status },
    select: { id: true },
  });
}

export async function incrementUserWarnings(userId: string) {
  return prisma.user.update({
    where: { id: userId },
    data: { warnings: { increment: 1 } },
    select: { id: true, username: true, warnings: true },
  });
}

export function countPendingReports(): Promise<number> {
  return prisma.report.count({ where: { status: "PENDING" } });
}

export async function findAdminUserId(): Promise<string | null> {
  if (!env.ADMIN_EMAIL) {
    return null;
  }

  const admin = await prisma.user.findFirst({
    where: {
      email: { equals: env.ADMIN_EMAIL, mode: "insensitive" },
    },
    select: { id: true },
  });

  return admin?.id ?? null;
}
