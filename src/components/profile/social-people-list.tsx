"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { EmptyState } from "@/components/layout/empty-state";
import { FocusAvatar } from "@/components/ui/focus-avatar";
import { InsetGroup } from "@/components/ui/inset-group";
import type { SocialListPerson } from "@/features/social/repository";

const REFRESH_MS = 12_000;

export function SocialPeopleList({ people }: { people: SocialListPerson[] }) {
  const router = useRouter();

  useEffect(() => {
    const interval = window.setInterval(() => {
      router.refresh();
    }, REFRESH_MS);

    return () => window.clearInterval(interval);
  }, [router]);

  if (people.length === 0) {
    return <EmptyState>Nobody here yet.</EmptyState>;
  }

  return (
    <InsetGroup>
      <ul>
        {people.map((person, index) => (
          <li key={person.username} className="relative">
            {index > 0 ? (
              <div
                aria-hidden
                className="absolute top-0 right-4 left-14 h-px bg-border"
              />
            ) : null}
            <Link
              href={`/u/${person.username}`}
              aria-label={
                person.focusingNow
                  ? `@${person.username}, focusing now`
                  : undefined
              }
              className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40 active:bg-muted/60"
            >
              <FocusAvatar
                avatarUrl={person.avatarUrl}
                petSpecies={person.pet?.species}
                size="sm"
                className={
                  person.focusingNow
                    ? "ring-2 ring-focusing ring-offset-2 ring-offset-background"
                    : undefined
                }
              />
              <div className="min-w-0 flex-1 text-left">
                <p className="truncate text-sm">@{person.username}</p>
                {person.pet ? (
                  <p className="truncate text-xs text-muted-foreground">
                    {person.pet.name}
                  </p>
                ) : null}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </InsetGroup>
  );
}
