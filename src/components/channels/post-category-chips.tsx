"use client";

import { POST_CATEGORIES, type PostCategory } from "@/config/categories";
import { cn } from "@/lib/utils";

export function PostCategoryChips({
  selected,
  onToggle,
  onClear,
  showAll = false,
  max,
  className,
}: {
  selected: readonly PostCategory[];
  onToggle: (category: PostCategory) => void;
  onClear?: () => void;
  showAll?: boolean;
  max?: number;
  className?: string;
}) {
  const atMax = max !== undefined && selected.length >= max;

  return (
    <div
      className={cn("flex flex-wrap gap-2", className)}
      role="group"
      aria-label="Categories"
    >
      {showAll ? (
        <CategoryChip
          label="All"
          pressed={selected.length === 0}
          onSelect={() => onClear?.()}
        />
      ) : null}
      {POST_CATEGORIES.map((category) => {
        const pressed = selected.includes(category);

        return (
          <CategoryChip
            key={category}
            label={category}
            pressed={pressed}
            disabled={!pressed && atMax}
            onSelect={() => onToggle(category)}
          />
        );
      })}
    </div>
  );
}

function CategoryChip({
  label,
  pressed,
  disabled = false,
  onSelect,
}: {
  label: string;
  pressed: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "shrink-0 rounded-full px-3 py-1.5 text-xs ring-1 ring-border/60",
        pressed
          ? "bg-foreground text-background"
          : "text-muted-foreground hover:bg-muted/50",
        disabled && "opacity-40",
      )}
    >
      {label}
    </button>
  );
}
