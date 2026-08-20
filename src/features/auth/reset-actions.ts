import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";

import { hashPassword } from "@/lib/password";

import {
  consumePasswordResetToken,
  deletePasswordResetToken,
  findCredentialsByEmail,
  findPasswordResetToken,
  replacePasswordResetToken,
} from "./repository";
import { resetPasswordSchema } from "./schema";

const TOKEN_TTL_MS = 60 * 60 * 1000;
const INVALID_RESET_TOKEN = "Invalid or expired token";

function appOrigin(): string {
  const raw = process.env["NEXT_PUBLIC_APP_URL"]?.trim();

  if (!raw) {
    return "http://localhost:3000";
  }

  return raw.replace(/\/$/, "");
}

/**
 * Issues a one-hour reset token for `email`, replacing any previous token.
 */
export async function generatePasswordResetToken(email: string): Promise<string> {
  const token = crypto.randomUUID();
  const expires = new Date(Date.now() + TOKEN_TTL_MS);

  await replacePasswordResetToken({
    email: email.trim().toLowerCase(),
    token,
    expires,
  });

  return token;
}

/**
 * Delivers the reset link. Uses Resend when `RESEND_API_KEY` is set;
 * otherwise logs the link for local development.
 */
export async function sendPasswordResetEmail(
  email: string,
  token: string,
): Promise<void> {
  const confirmLink = `${appOrigin()}/new-password?token=${encodeURIComponent(token)}`;
  const apiKey = process.env["RESEND_API_KEY"];

  if (typeof apiKey === "string" && apiKey.length > 0) {
    const from =
      process.env["RESEND_FROM"] ?? "Focus Space <onboarding@resend.dev>";
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Reset your Focus Space password",
        text: `Use this link to choose a new password. It expires in one hour.\n\n${confirmLink}`,
      }),
    });

    if (response.ok) {
      return;
    }
  }

  console.log(`[password-reset] ${email} ${confirmLink}`);
}

/**
 * Consumes a valid token and writes a new Argon2id password hash.
 */
export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = resetPasswordSchema.safeParse({ token, newPassword });

  if (!parsed.success) {
    const passwordIssue = parsed.error.issues.some(
      (issue) => issue.path[0] === "newPassword",
    );

    return {
      ok: false,
      error: passwordIssue
        ? z.prettifyError(parsed.error)
        : INVALID_RESET_TOKEN,
    };
  }

  const row = await findPasswordResetToken(parsed.data.token);

  if (!row || row.expires < new Date()) {
    if (row) {
      await deletePasswordResetToken(row.token);
    }

    return { ok: false, error: INVALID_RESET_TOKEN };
  }

  const user = await findCredentialsByEmail(row.email);

  if (!user) {
    await deletePasswordResetToken(row.token);

    return { ok: false, error: INVALID_RESET_TOKEN };
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);

  try {
    await consumePasswordResetToken({
      email: user.email,
      token: row.token,
      passwordHash,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return { ok: false, error: INVALID_RESET_TOKEN };
    }

    throw error;
  }

  return { ok: true };
}
