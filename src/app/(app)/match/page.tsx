import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { EditMatchProfileDialog } from "@/components/match/edit-match-profile-dialog";
import { MatchDeck } from "@/components/match/match-deck";
import { MatchLocked } from "@/components/match/match-locked";
import { MatchProfileSetup } from "@/components/match/match-profile-setup";
import { getMatchPage } from "@/features/matchmaking/get-match";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Match · Focus Space" };

export default async function MatchPage() {
  const user = await requireUser();
  const page = await getMatchPage(user.id);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8">
      <PageHeader
        title="Match"
        subtitle="Find a quiet partner. Mutual like starts a Duo."
        action={
          page.status === "ready" ? (
            <EditMatchProfileDialog
              initialData={{
                age: page.profile.age ?? undefined,
                studyLevel: page.profile.studyLevel ?? undefined,
                dailyGoalHours: page.profile.dailyGoalHours ?? undefined,
                tags: page.profile.tags,
                bio: page.profile.bio ?? undefined,
              }}
            />
          ) : null
        }
      />

      {page.status === "locked" ? <MatchLocked /> : null}

      {page.status === "in-squad" ? (
        <EmptyState>
          You already have a Squad.{" "}
          <Link
            href={`/rooms/${page.slug}`}
            className="text-foreground underline-offset-4 hover:underline"
          >
            Open {page.name}
          </Link>
        </EmptyState>
      ) : null}

      {page.status === "setup" ? (
        <MatchProfileSetup draft={page.draft} />
      ) : null}

      {page.status === "ready" ? (
        <MatchDeck candidates={page.candidates} />
      ) : null}
    </div>
  );
}
