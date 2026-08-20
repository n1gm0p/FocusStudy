import { z } from "zod";

import {
  MAX_POST_CATEGORIES,
  POST_CATEGORIES,
} from "@/config/categories";
import {
  containsProfanity,
  RESTRICTED_HANDLE_MESSAGE,
} from "@/lib/validations/profanity";

export const channelIdSchema = z.string().trim().min(1).max(64);
export const articleIdSchema = z.string().trim().min(1).max(64);
export const commentIdSchema = z.string().trim().min(1).max(64);

export const DISCOVER_CHANNEL_LIMIT = 5;
export const COMMENT_PAGE_SIZE = 10;
export const COMMENT_PAGE_MAX = 20;

/** Letters, digits, hyphen, underscore only — no spaces or URL-breaking chars. */
const SAFE_HANDLE_REGEX = /^[a-zA-Z0-9_-]+$/;

export const channelHandleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(
    z
      .string()
      .min(3, "Handle is too short")
      .max(30, "Handle is too long")
      .regex(
        SAFE_HANDLE_REGEX,
        "Use letters, numbers, hyphens, or underscores",
      )
      .refine((value) => !containsProfanity(value), {
        message: RESTRICTED_HANDLE_MESSAGE,
      }),
  );

export const channelSlugSchema = channelHandleSchema;

export function channelHref(handle: string): string {
  return `/c/${handle}`;
}

export function formatSubscriberCount(count: number): string {
  if (count < 1000) {
    return `${count} subs`;
  }

  const thousands = count / 1000;
  const compact =
    count < 10_000
      ? `${thousands.toFixed(1).replace(/\.0$/, "")}k`
      : `${Math.round(thousands)}k`;

  return `${compact} subs`;
}

export const MAX_COMMENT_LENGTH = 500;
export const MAX_ARTICLE_TITLE_LENGTH = 120;
export const MAX_ARTICLE_CONTENT_LENGTH = 10_000;
export const MAX_POST_CONTENT_LENGTH = 10_000;
/** JPEG data URL after client canvas (800px wide, quality 0.7). */
export const MAX_POST_IMAGE_LENGTH = 700_000;
export const MAX_POST_IMAGES = 6;

export const postImageDataUrlSchema = z
  .string()
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/, "Invalid image")
  .max(MAX_POST_IMAGE_LENGTH, "Image is too large");

export const createChannelSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name is too short")
    .max(50, "Name is too long"),
  handle: channelHandleSchema,
  description: z
    .union([z.string(), z.null()])
    .transform((value) => {
      if (value === null) {
        return null;
      }

      const trimmed = value.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .pipe(z.string().max(255).nullable()),
});

export type CreateChannelInput = z.infer<typeof createChannelSchema>;

const postTagsSchema = z
  .array(z.enum(POST_CATEGORIES))
  .max(MAX_POST_CATEGORIES)
  .optional()
  .default([])
  .transform((value) => [...new Set(value)])
  .pipe(z.array(z.enum(POST_CATEGORIES)).max(MAX_POST_CATEGORIES));

export const createPostSchema = z
  .object({
    channelId: channelIdSchema,
    title: z.string().trim().max(MAX_ARTICLE_TITLE_LENGTH).optional(),
    content: z.string().trim().max(MAX_POST_CONTENT_LENGTH),
    isFeynman: z.boolean().optional(),
    imageUrls: z
      .array(postImageDataUrlSchema)
      .max(MAX_POST_IMAGES)
      .optional()
      .default([]),
    tags: postTagsSchema,
  })
  .refine(
    (value) => value.content.length > 0 || value.imageUrls.length > 0,
    { message: "Content is empty" },
  );

export type CreatePostInput = z.infer<typeof createPostSchema>;
export const createArticleSchema = createPostSchema;
export type CreateArticleInput = CreatePostInput;

export const postCommentSchema = z.object({
  articleId: articleIdSchema,
  content: z
    .string()
    .trim()
    .min(1, "Comment is empty")
    .max(MAX_COMMENT_LENGTH),
});

export type PostCommentInput = z.infer<typeof postCommentSchema>;

export const replyToCommentSchema = z.object({
  parentId: commentIdSchema,
  content: z
    .string()
    .trim()
    .min(1, "Comment is empty")
    .max(MAX_COMMENT_LENGTH),
});

export type ReplyToCommentInput = z.infer<typeof replyToCommentSchema>;

export const voteCommentSchema = z.object({
  commentId: commentIdSchema,
});

export type VoteCommentInput = z.infer<typeof voteCommentSchema>;

export const getPostCommentsSchema = z.object({
  postId: articleIdSchema,
  cursor: z.string().trim().min(1).max(64).optional(),
  limit: z.number().int().min(1).max(COMMENT_PAGE_MAX).optional(),
});

export type GetPostCommentsInput = z.infer<typeof getPostCommentsSchema>;

export const moderateContentSchema = z.object({
  type: z.enum(["post", "comment"]),
  id: z.string().trim().min(1).max(64),
});

export type ModerateContentInput = z.infer<typeof moderateContentSchema>;
