import type { Metadata } from "next";
import Link from "next/link";

import { NewPasswordForm } from "@/components/auth/new-password-form";

export const metadata: Metadata = { title: "New password · Focus Space" };

type NewPasswordPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

function readToken(
  value: string | string[] | undefined,
): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const token = raw?.trim() ?? "";

  return token.length > 0 ? token : null;
}

export default async function NewPasswordPage({
  searchParams,
}: NewPasswordPageProps) {
  const token = readToken((await searchParams).token);

  return (
    <div className="flex w-full max-w-sm flex-col gap-6 rounded-2xl bg-background px-5 py-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-medium tracking-tight">
          New password
        </h1>
        {token ? (
          <p className="text-sm text-muted-foreground">
            Choose a new password for your account.
          </p>
        ) : null}
      </div>
      {token ? (
        <NewPasswordForm token={token} />
      ) : (
        <p role="alert" className="text-sm text-destructive">
          This reset link is missing or invalid.
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        <Link
          href="/forgot-password"
          className="text-foreground underline-offset-4 hover:underline"
        >
          Request a new link
        </Link>
      </p>
    </div>
  );
}
