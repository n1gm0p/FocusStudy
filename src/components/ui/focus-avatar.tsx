import { isPetSpecies, PetGlyph } from "@/components/pet/pet-avatar";
import { cn } from "@/lib/utils";

const FRAME: Record<"sm" | "md" | "lg" | "xl", string> = {
  sm: "size-10",
  md: "size-14",
  lg: "size-24",
  xl: "size-32",
};

const GLYPH: Record<"sm" | "md" | "lg" | "xl", string> = {
  sm: "size-5",
  md: "size-6",
  lg: "size-10",
  xl: "size-14",
};

export function FocusAvatar({
  avatarUrl,
  petSpecies,
  size = "md",
  className,
  style,
}: {
  avatarUrl?: string | null;
  petSpecies?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  style?: React.CSSProperties;
}) {
  const species = isPetSpecies(petSpecies) ? petSpecies : null;
  const photo = Boolean(avatarUrl);
  const overlay = photo && species !== null;

  return (
    <div
      aria-hidden
      style={style}
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted",
        FRAME[size],
        className,
      )}
    >
      {photo ? (
        // Data URLs skip next/image optimization; img is the supported MVP path.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl ?? ""}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}

      {overlay ? <div className="absolute inset-0 bg-black/40" /> : null}

      {species ? (
        <PetGlyph
          species={species}
          className={cn(
            "relative z-10",
            GLYPH[size],
            overlay
              ? "text-white drop-shadow-md motion-reduce:drop-shadow-none"
              : "text-foreground",
          )}
        />
      ) : photo ? null : (
        <span className="text-sm text-muted-foreground">@</span>
      )}
    </div>
  );
}
