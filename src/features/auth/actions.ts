"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";

import { isChannelHandleTaken } from "@/features/channels/repository";
import { signIn, signOut } from "@/lib/auth";
import { hashPassword } from "@/lib/password";

import type { AuthFormState, ForgotPasswordState } from "./form-state";
import {
  createUser,
  findCredentialsByEmail,
  isEmailTaken,
  isUsernameTaken,
  type UniqueField,
} from "./repository";
import {
  generatePasswordResetToken,
  resetPassword,
  sendPasswordResetEmail,
} from "./reset-actions";
import { forgotPasswordSchema, signInSchema, signUpSchema } from "./schema";

const AFTER_SIGN_IN = "/dashboard";

/** New accounts complete initiation before reaching the dashboard. */
const AFTER_SIGN_UP = "/onboarding";

/** Sign-in never distinguishes bad input, unknown account and wrong password. */
const INVALID_CREDENTIALS = "Invalid email or password";

const CONFLICT_MESSAGE: Record<UniqueField, string> = {
  email: "This email is already registered",
  username: "This username is already taken",
};

export async function signInAction(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    return { error: INVALID_CREDENTIALS };
  }

  try {
    await signIn("credentials", { ...parsed.data, redirectTo: AFTER_SIGN_IN });
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        error:
          error.type === "CredentialsSignin"
            ? INVALID_CREDENTIALS
            : "Sign in is temporarily unavailable",
      };
    }

    throw error;
  }

  return { error: null };
}

export async function signUpAction(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    return { error: z.prettifyError(parsed.error) };
  }

  const { email, username, password } = parsed.data;
  const [emailTaken, usernameTaken, channelHandleTaken] = await Promise.all([
    isEmailTaken(email),
    isUsernameTaken(username),
    isChannelHandleTaken(username),
  ]);

  if (emailTaken) {
    return { error: CONFLICT_MESSAGE.email };
  }

  if (usernameTaken) {
    return { error: CONFLICT_MESSAGE.username };
  }

  if (channelHandleTaken) {
    return { error: "This username is already taken by a channel." };
  }

  const created = await createUser({
    email,
    username,
    passwordHash: await hashPassword(password),
  });

  if (!created.ok) {
    return { error: CONFLICT_MESSAGE[created.conflict] };
  }

  try {
    await signIn("credentials", { email, password, redirectTo: AFTER_SIGN_UP });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Account created, but sign in failed. Try again." };
    }

    throw error;
  }

  return { error: null };
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}

export async function requestPasswordResetAction(
  _state: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    return { error: "Enter a valid email", sent: false };
  }

  const user = await findCredentialsByEmail(parsed.data.email);

  if (user) {
    const token = await generatePasswordResetToken(user.email);
    await sendPasswordResetEmail(user.email, token);
  }

  return { error: null, sent: true };
}

export async function resetPasswordAction(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const token = String(formData.get("token") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  const result = await resetPassword(token, newPassword);

  if (!result.ok) {
    return { error: result.error };
  }

  redirect("/sign-in?reset=1");
}
