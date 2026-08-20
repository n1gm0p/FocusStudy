"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Eye, Flame, X } from "lucide-react";

import { EmptyState } from "@/components/layout/empty-state";
import { Button } from "@/components/ui/button";
import { FocusAvatar } from "@/components/ui/focus-avatar";
import { processSwipe } from "@/features/matchmaking/actions";
import type { MatchCandidate } from "@/features/matchmaking/get-match";
import { useUserSocket } from "@/lib/realtime/use-user-socket";
import { cn } from "@/lib/utils";

function streakLabel(days: number): string {
  if (days === 1) {
    return "1 day streak";
  }

  return `${days} day streak`;
}

function criteriaLine(candidate: MatchCandidate): string | null {
  const parts: string[] = [];

  if (candidate.age != null) {
    parts.push(`${candidate.age} y.o.`);
  }

  if (candidate.studyLevel) {
    parts.push(candidate.studyLevel);
  }

  if (candidate.dailyGoalHours != null) {
    parts.push(`${candidate.dailyGoalHours}h/day goal`);
  }

  return parts.length > 0 ? parts.join(" • ") : null;
}

export function MatchDeck({ candidates }: { candidates: MatchCandidate[] }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useUserSocket({
    onMatchSuccess: (payload) => {
      router.push(`/rooms/${payload.slug}`);
    },
  });

  const current = candidates[index];

  if (!current) {
    return <EmptyState>No one around right now.</EmptyState>;
  }

  const criteria = criteriaLine(current);

  function swipe(isLike: boolean) {
    if (pending || !current) {
      return;
    }

    const targetId = current.userId;
    setError(null);
    startTransition(async () => {
      const result = await processSwipe(targetId, isLike);

      // redirect() from a successful match never returns a result.
      if (!result) {
        return;
      }

      if (!result.ok) {
        setError(result.error ?? "Could not swipe");
        return;
      }

      if (result.matched && result.slug) {
        router.push(`/rooms/${result.slug}`);
        return;
      }

      setIndex((value) => value + 1);
    });
  }

  return (
    <div className="flex flex-col items-center gap-8">
      <article
        className={cn(
          "flex w-full max-w-sm flex-col items-center rounded-[2rem] bg-background px-8 py-12 shadow-sm ring-1",
          current.hasLikedYou ? "ring-primary" : "ring-border/50",
        )}
      >
        {current.hasLikedYou ? (
          <p className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs text-primary">
            <Eye className="size-3.5" strokeWidth={1.75} aria-hidden />
            Wants to focus
          </p>
        ) : null}
        <FocusAvatar
          avatarUrl={current.avatarUrl}
          petSpecies={current.petSpecies}
          size="lg"
        />
        <p className="mt-6 font-heading text-lg font-medium tracking-tight">
          @{current.username}
        </p>
        <p className="mt-1 text-sm tabular-nums text-muted-foreground">
          {current.petName ? `${current.petName} · ` : null}
          Level {current.petLevel}
          {" · "}
          {streakLabel(current.streakDays)}
        </p>
        {criteria ? (
          <p className="mt-3 text-sm text-muted-foreground">{criteria}</p>
        ) : null}
        {current.bio ? (
          <p className="mt-3 max-w-xs text-center text-sm italic text-muted-foreground">
            {current.bio}
          </p>
        ) : null}
        {current.tags.length > 0 ? (
          <ul className="mt-6 flex flex-wrap justify-center gap-2">
            {current.tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full bg-muted/70 px-3 py-1 text-xs text-muted-foreground"
              >
                {tag}
              </li>
            ))}
          </ul>
        ) : null}
      </article>

      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : null}

      <div className="flex items-center gap-6">
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          aria-label="Skip"
          disabled={pending}
          onClick={() => swipe(false)}
          className="size-16 rounded-full"
        >
          <X className="size-6" strokeWidth={1.75} />
        </Button>
        <Button
          type="button"
          size="icon-lg"
          aria-label="Let's Focus"
          disabled={pending}
          onClick={() => swipe(true)}
          className="size-16 rounded-full"
        >
          <Flame className="size-6" strokeWidth={1.75} />
        </Button>
      </div>
    </div>
  );
}
