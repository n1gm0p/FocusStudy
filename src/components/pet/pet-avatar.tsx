import { Cat, PawPrint, Rabbit, Squirrel, type LucideIcon } from "lucide-react";

import type { PetSpecies } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

const SPECIES_ICON: Record<PetSpecies, LucideIcon> = {
  CAT: Cat,
  FOX: Squirrel,
  BEAR: PawPrint,
  BUNNY: Rabbit,
};

export const SPECIES_LABEL: Record<PetSpecies, string> = {
  CAT: "Cat",
  FOX: "Fox",
  BEAR: "Bear",
  BUNNY: "Bunny",
};

export function isPetSpecies(value: string | null | undefined): value is PetSpecies {
  return value === "CAT" || value === "FOX" || value === "BEAR" || value === "BUNNY";
}

export function PetGlyph({
  species,
  className,
}: {
  species: PetSpecies;
  className?: string;
}) {
  const Icon = SPECIES_ICON[species];

  return <Icon className={className} strokeWidth={1.5} aria-hidden />;
}

export function companionCaption(
  name: string,
  species: PetSpecies,
  level: number,
): string {
  const speciesLabel = SPECIES_LABEL[species];
  const identity = name === speciesLabel ? speciesLabel : `${name} · ${speciesLabel}`;

  return `${identity} · Level ${level}`;
}

type PetAvatarProps = {
  species: PetSpecies;
  size?: "sm" | "default" | "lg";
  className?: string;
};

export function PetAvatar({
  species,
  size = "default",
  className,
}: PetAvatarProps) {
  const Icon = SPECIES_ICON[species];

  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-[1.75rem] bg-muted text-muted-foreground",
        size === "sm" && "size-10 rounded-2xl",
        size === "default" && "size-14",
        size === "lg" && "size-24",
        className,
      )}
    >
      <Icon
        className={cn(
          size === "sm" && "size-5",
          size === "default" && "size-6",
          size === "lg" && "size-10",
        )}
        strokeWidth={1.5}
      />
    </span>
  );
}
