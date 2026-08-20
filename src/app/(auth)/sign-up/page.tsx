import type { Metadata } from "next";
import Link from "next/link";

import { AuthForm } from "@/components/auth/auth-form";
import { signUpAction } from "@/features/auth/actions";

export const metadata: Metadata = { title: "Create account · Focus Space" };

export default function SignUpPage() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-6 rounded-2xl bg-background px-5 py-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-medium tracking-tight">
          Create account
        </h1>
        <p className="text-sm text-muted-foreground">
          Start your first focus session.
        </p>
      </div>
      <AuthForm
        action={signUpAction}
        submitLabel="Create account"
        withUsername
      />
      <p className="text-sm text-muted-foreground">
        Already registered?{" "}
        <Link
          href="/sign-in"
          className="text-foreground underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
