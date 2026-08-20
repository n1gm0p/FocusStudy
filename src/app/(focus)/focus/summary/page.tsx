import type { Metadata } from "next";

import { FocusSummary } from "@/components/focus/focus-summary";
import { getPet } from "@/features/pet/repository";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Session complete · Focus Space" };

export default async function FocusSummaryPage() {
  const user = await requireUser();
  const pet = await getPet(user.id);

  return (
    <FocusSummary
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
  );
}
