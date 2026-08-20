import { z } from "zod";

export const CONTENT_REPORT_REASONS = [
  "spam",
  "toxicity",
  "offtopic",
] as const;

export const PROFILE_REPORT_REASONS = [
  "inappropriate_profile",
  "toxicity",
  "spam",
] as const;

export const REPORT_REASONS = [
  "spam",
  "toxicity",
  "offtopic",
  "inappropriate_profile",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  spam: "Спам",
  toxicity: "Токсичность",
  offtopic: "Оффтоп",
  inappropriate_profile: "Неприемлемый профиль",
};

export const REPORT_TARGET_TYPES = [
  "post",
  "comment",
  "user",
  "channel",
] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const REPORT_STATUSES = ["PENDING", "RESOLVED", "REJECTED"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const createReportSchema = z
  .object({
    type: z.enum(REPORT_TARGET_TYPES),
    id: z.string().trim().min(1).max(64),
    reason: z.enum(REPORT_REASONS),
  })
  .strict();

export type CreateReportInput = z.infer<typeof createReportSchema>;

export const reportIdSchema = z.object({
  reportId: z.string().trim().min(1).max(64),
});

export const resolveReportSchema = z.object({
  reportId: z.string().trim().min(1).max(64),
  status: z.enum(["RESOLVED", "REJECTED"]),
});
