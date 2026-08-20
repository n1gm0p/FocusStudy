"use client";

import { motion, useReducedMotion } from "framer-motion";

import { EmptyState } from "@/components/layout/empty-state";
import { FocusAvatar } from "@/components/ui/focus-avatar";
import type { RoomParticipantState } from "@/features/rooms/repository";
import { cn } from "@/lib/utils";

function DeskAvatar({
  person,
  focusing,
}: {
  person: RoomParticipantState;
  focusing: boolean;
}) {
  return (
    <FocusAvatar
      avatarUrl={person.avatarUrl}
      petSpecies={person.petSpecies}
      size="sm"
      className={
        focusing
          ? "ring-2 ring-focusing ring-offset-2 ring-offset-background"
          : undefined
      }
    />
  );
}

export function RoomDeskGrid({
  participants,
}: {
  participants: RoomParticipantState[];
}) {
  const shouldReduceMotion = useReducedMotion();

  if (participants.length === 0) {
    return <EmptyState>Nobody here right now.</EmptyState>;
  }

  return (
    <ul className="grid grid-cols-4 content-start items-start gap-2">
      {participants.map((person) => {
        const focusing = person.status === "FOCUSING";

        return (
          <li key={person.userId} className="min-w-0">
            <motion.div
              initial={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : { opacity: 0, scale: 0.95 }
              }
              animate={{ opacity: 1, scale: 1 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.2, ease: "easeOut" }
              }
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl px-1 py-3",
                focusing
                  ? "bg-[#95d5b2]/10"
                  : "text-muted-foreground opacity-70",
              )}
            >
              <DeskAvatar person={person} focusing={focusing} />
              <p className="w-full truncate text-center text-xs">
                @{person.username}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {focusing ? "Focusing" : "Idle"}
              </p>
            </motion.div>
          </li>
        );
      })}
    </ul>
  );
}
