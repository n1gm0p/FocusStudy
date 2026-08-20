"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

import { SyncStatus } from "@/components/focus/sync-status";
import { useFocusSync } from "@/components/focus/use-focus-sync";
import { PetAvatar } from "@/components/pet/pet-avatar";
import { Button } from "@/components/ui/button";
import {
  getLocalFocusSummary,
  getNoLocalFocusSummary,
  subscribeLocalFocusSummary,
} from "@/features/focus/local-summary";
import { getPetProgress } from "@/features/pet/progress";
import type { PetSpecies } from "@/generated/prisma/enums";
import { formatFocusDuration } from "@/lib/duration";

type FocusSummaryProps = {
  pet: {
    name: string;
    species: PetSpecies;
    experience: number;
  } | null;
};

export function FocusSummary({ pet }: FocusSummaryProps) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const summary = useSyncExternalStore(
    subscribeLocalFocusSummary,
    getLocalFocusSummary,
    getNoLocalFocusSummary,
  );

  useFocusSync();

  useEffect(() => {
    if (hydrated && !summary) {
      router.replace("/dashboard");
    }
  }, [hydrated, summary, router]);

  if (!summary) {
    return null;
  }

  const level = pet ? getPetProgress(pet.experience).level : null;

  return (
    <div className="flex flex-col items-center gap-10 text-center">
      {pet ? <PetAvatar species={pet.species} /> : null}

      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-xl font-medium tracking-tight">
          Session complete
        </h1>
        <p className="text-5xl font-medium tracking-tight tabular-nums">
          {formatFocusDuration(summary.elapsedSec)}
        </p>
        {summary.taskName ? (
          <p className="text-sm text-muted-foreground">{summary.taskName}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1 text-sm text-muted-foreground">
        {summary.completed ? (
          <p>
            <span className="text-foreground">+{summary.xpEarned} XP</span>
            {pet ? ` for ${pet.name}` : null}
          </p>
        ) : (
          <p>Session saved — no XP for an early end</p>
        )}
        {level === null ? null : <p>Level {level}</p>}
      </div>

      <p className="text-sm text-muted-foreground">
        That time is yours. Come back when you are ready.
      </p>

      <SyncStatus />

      <Button asChild size="cta">
        <Link href="/dashboard">Back to Home</Link>
      </Button>
    </div>
  );
}
