"use server";

import {
  listFeedPostsByTag,
  listFeedPostsByText,
  type FeedPost,
} from "@/features/channels/repository";
import { requireUser } from "@/lib/auth/session";

import {
  searchUsersByUsername,
  type UserSearchHit,
} from "./repository";
import {
  SEARCH_POST_LIMIT,
  postTextSearchSchema,
  searchQuerySchema,
  tagSearchQuerySchema,
} from "./schema";

export type SearchUsersResult = {
  ok: boolean;
  users: UserSearchHit[];
  error?: string;
};

export type SearchPostsResult = {
  ok: boolean;
  posts: FeedPost[];
  error?: string;
};

export async function searchUsersAction(
  rawQuery: string,
): Promise<SearchUsersResult> {
  await requireUser();

  const parsed = searchQuerySchema.safeParse(rawQuery);

  if (!parsed.success) {
    return { ok: false, users: [], error: "Invalid query" };
  }

  if (parsed.data.length === 0) {
    return { ok: true, users: [] };
  }

  const users = await searchUsersByUsername(parsed.data);

  return { ok: true, users };
}

export async function searchPostsByTag(
  query: string,
): Promise<SearchPostsResult> {
  const user = await requireUser();
  const category = tagSearchQuerySchema.safeParse(query);

  if (category.success) {
    const posts = await listFeedPostsByTag(
      category.data,
      user.id,
      SEARCH_POST_LIMIT,
    );

    return { ok: true, posts };
  }

  const parsed = postTextSearchSchema.safeParse(query);

  if (!parsed.success || parsed.data.length === 0) {
    return { ok: true, posts: [] };
  }

  const posts = await listFeedPostsByText(
    parsed.data,
    user.id,
    SEARCH_POST_LIMIT,
  );

  return { ok: true, posts };
}
