"use server";

import { revalidatePath } from "next/cache";

import {
  hideArticle,
  hideComment,
} from "@/features/channels/repository";
import { getAdminUser } from "@/lib/auth/admin";
import { requireUser } from "@/lib/auth/session";
import { signalUser } from "@/lib/realtime/signal-user";

import {
  createReport as insertReport,
  findAdminUserId,
  findReportById,
  findReportableUserByUsername,
  findVisibleArticleAuthor,
  findVisibleChannelCreator,
  findVisibleCommentAuthor,
  hasPendingReport,
  incrementUserWarnings,
  setReportStatus,
} from "./repository";
import {
  createReportSchema,
  reportIdSchema,
  resolveReportSchema,
  type CreateReportInput,
} from "./schema";

export type ReportActionResult = {
  ok: boolean;
  error?: string;
};

function revalidateHq(): void {
  revalidatePath("/hq-panel");
}

type ReportTarget = {
  authorId: string;
  articleId?: string;
  commentId?: string;
};

async function resolveReportTarget(
  type: CreateReportInput["type"],
  id: string,
): Promise<ReportTarget | null> {
  if (type === "post") {
    const article = await findVisibleArticleAuthor(id);
    return article
      ? { authorId: article.authorId, articleId: article.id }
      : null;
  }

  if (type === "comment") {
    const comment = await findVisibleCommentAuthor(id);
    return comment
      ? { authorId: comment.authorId, commentId: comment.id }
      : null;
  }

  if (type === "user") {
    const reported = await findReportableUserByUsername(id);
    return reported ? { authorId: reported.id } : null;
  }

  const channel = await findVisibleChannelCreator(id);
  return channel ? { authorId: channel.creatorId } : null;
}

export async function createReport(
  data: unknown,
): Promise<ReportActionResult> {
  const user = await requireUser();
  const parsed = createReportSchema.safeParse(data);

  if (!parsed.success) {
    return { ok: false, error: "Invalid report" };
  }

  const target = await resolveReportTarget(parsed.data.type, parsed.data.id);

  if (!target) {
    return { ok: false, error: "Content not found" };
  }

  if (target.authorId === user.id) {
    return { ok: false, error: "You cannot report your own content" };
  }

  const alreadyFiled = await hasPendingReport({
    reporterId: user.id,
    articleId: target.articleId,
    commentId: target.commentId,
    reportedUserId: target.authorId,
  });

  if (alreadyFiled) {
    return { ok: false, error: "Already reported" };
  }

  await insertReport({
    reporterId: user.id,
    reportedUserId: target.authorId,
    reason: parsed.data.reason,
    articleId: target.articleId,
    commentId: target.commentId,
  });

  revalidateHq();

  const adminId = await findAdminUserId();

  if (adminId && adminId !== user.id) {
    await signalUser(adminId, "report:new");
  }

  return { ok: true };
}

async function requireAdminAction(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  const admin = await getAdminUser();

  if (!admin) {
    return { ok: false, error: "Forbidden" };
  }

  return { ok: true };
}

export async function hideReportedContent(
  reportId: string,
): Promise<ReportActionResult> {
  const gate = await requireAdminAction();

  if (!gate.ok) {
    return gate;
  }

  const parsed = reportIdSchema.safeParse({ reportId });

  if (!parsed.success) {
    return { ok: false, error: "Invalid report" };
  }

  const report = await findReportById(parsed.data.reportId);

  if (!report) {
    return { ok: false, error: "Not found" };
  }

  if (report.articleId) {
    const hidden = await hideArticle(report.articleId);

    if (!hidden) {
      return { ok: false, error: "Not found" };
    }

    revalidatePath(`/c/${hidden.handle}`);
  } else if (report.commentId) {
    const hidden = await hideComment(report.commentId);

    if (!hidden) {
      return { ok: false, error: "Not found" };
    }

    revalidatePath(`/c/${hidden.handle}`);
  } else {
    return { ok: false, error: "No content" };
  }

  revalidateHq();

  return { ok: true };
}

export async function warnReportedUser(
  reportId: string,
): Promise<ReportActionResult> {
  const gate = await requireAdminAction();

  if (!gate.ok) {
    return gate;
  }

  const parsed = reportIdSchema.safeParse({ reportId });

  if (!parsed.success) {
    return { ok: false, error: "Invalid report" };
  }

  const report = await findReportById(parsed.data.reportId);

  if (!report) {
    return { ok: false, error: "Not found" };
  }

  const updated = await incrementUserWarnings(report.reportedUserId);
  revalidatePath(`/u/${updated.username}`);
  revalidateHq();

  return { ok: true };
}

export async function closeReport(
  reportId: string,
  status: "RESOLVED" | "REJECTED",
): Promise<ReportActionResult> {
  const gate = await requireAdminAction();

  if (!gate.ok) {
    return gate;
  }

  const parsed = resolveReportSchema.safeParse({ reportId, status });

  if (!parsed.success) {
    return { ok: false, error: "Invalid report" };
  }

  const report = await findReportById(parsed.data.reportId);

  if (!report) {
    return { ok: false, error: "Not found" };
  }

  await setReportStatus(parsed.data.reportId, parsed.data.status);
  revalidateHq();

  return { ok: true };
}
