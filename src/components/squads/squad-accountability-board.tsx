"use client";

import { motion, useReducedMotion } from "framer-motion";

import { FocusAvatar } from "@/components/ui/focus-avatar";
import type { SquadMemberView } from "@/features/squads/get-dojo";
import { cn } from "@/lib/utils";

function streakLabel(days: number): string {
  if (days === 1) {
    return "1 day streak";
  }

  return `${days} day streak`;
}

function StatusDot({ focusing }: { focusing: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-2 shrink-0 rounded-full",
        focusing
          ? "bg-[var(--focusing)] motion-safe:animate-pulse"
          : "bg-muted-foreground/40",
      )}
    />
  );
}

export function SquadAccountabilityBoard({
  memberships,
}: {
  memberships: SquadMemberView[];
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section className="flex flex-col gap-3">
      <p className="px-1 text-xs tracking-wide text-muted-foreground">
        Accountability
      </p>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {memberships.map((member) => {
          const focusing = member.status === "FOCUSING";

          return (
            <li key={member.userId}>
              <motion.article
                initial={
                  shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }
                }
                animate={{ opacity: 1 }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.2, ease: "easeOut" }
                }
                className="flex flex-col gap-2 rounded-2xl border border-primary/20 bg-muted/30 px-3 py-3"
              >
                <FocusAvatar
                  avatarUrl={member.avatarUrl}
                  petSpecies={member.petSpecies}
                  size="sm"
                  className={
                    focusing
                      ? "ring-2 ring-focusing ring-offset-2 ring-offset-background"
                      : undefined
                  }
                />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="truncate text-sm">@{member.username}</p>
                  <p className="text-[11px] tabular-nums text-muted-foreground">
                    {member.petName ? `${member.petName} · ` : null}
                    {streakLabel(member.streakDays)}
                  </p>
                </div>
                <p className="flex items-center gap-1.5 text-[11px] tracking-wide">
                  <StatusDot focusing={focusing} />
                  <span
                    className={
                      focusing ? "text-foreground" : "text-muted-foreground"
                    }
                  >
                    {focusing ? "FOCUSING" : "IDLE"}
                  </span>
                </p>
              </motion.article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
