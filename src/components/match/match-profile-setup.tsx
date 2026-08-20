"use client";

import { ChevronDown } from "lucide-react";
import { Select } from "radix-ui";
import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { updateMatchProfile } from "@/features/matchmaking/actions";
import type { MatchProfileDraft } from "@/features/matchmaking/get-match";
import {
  DAILY_GOAL_OPTIONS,
  MATCH_BIO_MAX,
  STUDY_LEVELS,
  type StudyLevel,
} from "@/features/matchmaking/schema";
import { isMatchTag, MATCH_TAGS, type MatchTag } from "@/features/matchmaking/tags";
import { cn } from "@/lib/utils";

const fieldClass =
  "h-11 w-full rounded-2xl bg-muted/40 px-4 text-sm outline-none ring-1 ring-border/50 placeholder:text-muted-foreground/70 focus:ring-primary/30";

function QuietSelect({
  id,
  value,
  placeholder,
  onValueChange,
  options,
}: {
  id: string;
  value: string;
  placeholder: string;
  onValueChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <Select.Root value={value || undefined} onValueChange={onValueChange}>
      <Select.Trigger
        id={id}
        type="button"
        className={cn(
          fieldClass,
          "flex items-center justify-between gap-2 text-left font-sans data-[state=open]:ring-primary/30",
          !value && "text-muted-foreground",
        )}
      >
        <Select.Value placeholder={placeholder} />
        <Select.Icon>
          <ChevronDown
            className="size-4 shrink-0 text-muted-foreground"
            strokeWidth={1.75}
          />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={6}
          className="pointer-events-auto z-[60] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-2xl bg-background p-1 ring-1 ring-border/60"
        >
          <Select.Viewport>
            {options.map((option) => (
              <Select.Item
                key={option.value}
                value={option.value}
                className="cursor-pointer rounded-xl px-3 py-2.5 text-sm outline-none select-none data-[highlighted]:bg-muted data-[state=checked]:bg-muted"
              >
                <Select.ItemText>{option.label}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

export type MatchProfileInitialData = {
  age?: number;
  studyLevel?: string;
  dailyGoalHours?: number;
  tags?: string[];
  bio?: string;
};

type MatchProfileSetupProps = {
  draft?: MatchProfileDraft;
  initialData?: MatchProfileInitialData;
  onSaved?: () => void;
};

function asStudyLevel(value: string | null | undefined): StudyLevel | "" {
  if (value && (STUDY_LEVELS as readonly string[]).includes(value)) {
    return value as StudyLevel;
  }

  return "";
}

function initialTags(
  initialData?: MatchProfileInitialData,
  draft?: MatchProfileDraft,
): MatchTag[] {
  if (initialData?.tags) {
    return initialData.tags.filter(isMatchTag);
  }

  return draft?.tags ?? [];
}

export function MatchProfileSetup({
  draft,
  initialData,
  onSaved,
}: MatchProfileSetupProps) {
  const router = useRouter();
  const fieldId = useId();
  const editing = initialData !== undefined;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [age, setAge] = useState(
    (initialData?.age ?? draft?.age)?.toString() ?? "",
  );
  const [studyLevel, setStudyLevel] = useState<StudyLevel | "">(
    asStudyLevel(initialData?.studyLevel ?? draft?.studyLevel),
  );
  const [dailyGoalHours, setDailyGoalHours] = useState(
    (initialData?.dailyGoalHours ?? draft?.dailyGoalHours)?.toString() ?? "",
  );
  const [tags, setTags] = useState<MatchTag[]>(() =>
    initialTags(initialData, draft),
  );
  const [bio, setBio] = useState(initialData?.bio ?? draft?.bio ?? "");

  const canSave =
    age.trim().length > 0 && studyLevel !== "" && dailyGoalHours !== "";

  function toggleTag(tag: MatchTag) {
    setTags((current) =>
      current.includes(tag)
        ? current.filter((value) => value !== tag)
        : [...current, tag],
    );
  }

  function save() {
    if (!canSave || pending) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await updateMatchProfile({
        age: Number.parseInt(age, 10),
        studyLevel,
        dailyGoalHours: Number.parseInt(dailyGoalHours, 10),
        tags,
        bio,
      });

      if (!result.ok) {
        setError(result.error ?? "Could not save");
        return;
      }

      if (onSaved) {
        onSaved();
        return;
      }

      router.refresh();
    });
  }

  return (
    <form
      className="flex flex-col gap-8"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <section className="flex flex-col gap-2">
        <label
          htmlFor={`${fieldId}-age`}
          className="text-sm text-muted-foreground"
        >
          Age
        </label>
        <input
          id={`${fieldId}-age`}
          type="number"
          inputMode="numeric"
          min={13}
          max={99}
          value={age}
          onChange={(event) => setAge(event.target.value)}
          className={fieldClass}
        />
      </section>

      <section className="flex flex-col gap-2">
        <label
          htmlFor={`${fieldId}-study-level`}
          className="text-sm text-muted-foreground"
        >
          Study level
        </label>
        <QuietSelect
          id={`${fieldId}-study-level`}
          value={studyLevel}
          placeholder="Select"
          onValueChange={(value) => setStudyLevel(value as StudyLevel)}
          options={STUDY_LEVELS.map((level) => ({
            value: level,
            label: level,
          }))}
        />
      </section>

      <section className="flex flex-col gap-2">
        <label
          htmlFor={`${fieldId}-daily-goal`}
          className="text-sm text-muted-foreground"
        >
          Daily goal
        </label>
        <QuietSelect
          id={`${fieldId}-daily-goal`}
          value={dailyGoalHours}
          placeholder="Select"
          onValueChange={setDailyGoalHours}
          options={DAILY_GOAL_OPTIONS.map((option) => ({
            value: String(option.hours),
            label: option.label,
          }))}
        />
      </section>

      <section className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">Tags</p>
        <div className="flex flex-wrap gap-2">
          {MATCH_TAGS.map((tag) => {
            const selected = tags.includes(tag);

            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                aria-pressed={selected}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs ring-1 ring-border/60",
                  selected
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted/50",
                )}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <label
          htmlFor={`${fieldId}-bio`}
          className="text-sm text-muted-foreground"
        >
          Bio
        </label>
        <input
          id={`${fieldId}-bio`}
          value={bio}
          maxLength={MATCH_BIO_MAX}
          onChange={(event) => setBio(event.target.value)}
          className={fieldClass}
        />
        <p className="text-xs tabular-nums text-muted-foreground">
          {bio.length}/{MATCH_BIO_MAX}
        </p>
      </section>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <Button type="submit" size="cta" disabled={pending || !canSave}>
        {pending
          ? "Saving…"
          : editing
            ? "Save Changes"
            : "Save & Enter Matchmaking"}
      </Button>
    </form>
  );
}
