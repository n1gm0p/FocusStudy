import { z } from "zod";

import { FocusGoal, PetSpecies } from "@/generated/prisma/enums";

export const onboardingSchema = z.object({
  goal: z.enum(FocusGoal),
  petSpecies: z.enum(PetSpecies),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;

/** The companion step never asks for a name, so it follows from the species. */
export const DEFAULT_PET_NAME: Record<PetSpecies, string> = {
  CAT: "Cat",
  FOX: "Fox",
  BEAR: "Bear",
  BUNNY: "Bunny",
};
