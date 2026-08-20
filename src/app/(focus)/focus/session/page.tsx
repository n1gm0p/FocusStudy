import type { Metadata } from "next";
import { Suspense } from "react";

import { FocusSessionBootstrap } from "@/components/focus/focus-session-bootstrap";
import { FocusTimer } from "@/components/focus/focus-timer";
import { getPet } from "@/features/pet/repository";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Focusing · Focus Space" };

export default async function FocusSessionPage() {
  const user = await requireUser();
  const pet = await getPet(user.id);

  return (
    <>
      <Suspense fallback={null}>
        <FocusSessionBootstrap />
      </Suspense>
      <FocusTimer
        petSpecies={pet?.species ?? null}
        pet={
          pet
            ? {
                name: pet.name,
                species: pet.species,
                experience: pet.experience,
              }
            : null
        }
      />
    </>
  );
}
