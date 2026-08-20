import { z } from "zod";

import { resolvePostCategory } from "@/config/categories";

export const SEARCH_POST_LIMIT = 40;

export const searchQuerySchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(30);

export type SearchQuery = z.infer<typeof searchQuerySchema>;

export const postTextSearchSchema = z.string().trim().max(80);

export const tagSearchQuerySchema = z
  .string()
  .trim()
  .max(40)
  .transform((value) => resolvePostCategory(value))
  .refine((value): value is NonNullable<typeof value> => value !== null);

export type TagSearchQuery = z.infer<typeof tagSearchQuerySchema>;
