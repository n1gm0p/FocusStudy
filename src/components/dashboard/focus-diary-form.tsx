"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { createDailyReflection } from "@/features/diary/actions";
import { MAX_REFLECTION_LENGTH } from "@/features/diary/schema";

export function FocusDiaryForm() {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const canSave = content.trim().length > 0 && !pending;

  function save() {
    if (!canSave) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await createDailyReflection(content);

      if (!result.ok) {
        setError(result.error ?? "Could not save");
        return;
      }

      router.refresh();
    });
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <textarea
        value={content}
        maxLength={MAX_REFLECTION_LENGTH}
        rows={4}
        placeholder="What did you achieve today?"
        aria-label="What did you achieve today?"
        onChange={(event) => setContent(event.target.value)}
        className="min-h-[6rem] resize-none rounded-2xl bg-muted/40 px-4 py-3 text-sm leading-relaxed outline-none ring-1 ring-border/50 placeholder:text-muted-foreground/70 focus:ring-primary/25"
      />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="flex justify-end">
        <Button
          type="submit"
          size="sm"
          disabled={!canSave}
          className="rounded-full px-4"
        >
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
