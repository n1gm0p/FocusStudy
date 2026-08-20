import type { Metadata } from "next";
import Link from "next/link";

import { AuthForm } from "@/components/auth/auth-form";
import { ResetSuccessToast } from "@/components/auth/reset-success-toast";
import { signInAction } from "@/features/auth/actions";

export const metadata: Metadata = { title: "Sign in · Focus Space" };

type SignInPageProps = {
  searchParams: Promise<{ reset?: string | string[] }>;
};

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const reset = (await searchParams).reset;
  const showResetToast = reset === "1" || (Array.isArray(reset) && reset[0] === "1");

  return (
    <div className="flex w-full max-w-sm flex-col gap-6 rounded-2xl bg-background px-5 py-6">
      {showResetToast ? <ResetSuccessToast /> : null}
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-medium tracking-tight">
          Sign in
        </h1>
        <p className="text-sm text-muted-foreground">
          Continue your focus sessions.
        </p>
      </div>
      <AuthForm action={signInAction} submitLabel="Sign in" />
      <p className="text-sm">
        <Link
          href="/forgot-password"
          className="text-muted-foreground underline-offset-4 hover:underline"
        >
          Forgot password?
        </Link>
      </p>
      <p className="text-sm text-muted-foreground">
        No account yet?{" "}
        <Link
          href="/sign-up"
          className="text-foreground underline-offset-4 hover:underline"
        >
          Create one
        </Link>
      </p>
    </div>
  );
}
