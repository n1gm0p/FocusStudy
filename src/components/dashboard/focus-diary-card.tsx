import { Lock } from "lucide-react";

import { FocusDiaryForm } from "@/components/dashboard/focus-diary-form";
import { InsetGroup } from "@/components/ui/inset-group";
import { getDiaryPage } from "@/features/diary/get-diary";
import { cn } from "@/lib/utils";

const TITLE = "Today's reflection";

function remainingMinutes(focusedSec: number, unlockSec: number): number {
  return Math.max(0, Math.ceil((unlockSec - focusedSec) / 60));
}

export async function FocusDiaryCard({
  userId,
  timeZone,
}: {
  userId: string;
  timeZone: string;
}) {
  const diary = await getDiaryPage(userId, timeZone);
  const focusedMin = Math.floor(diary.focusedSec / 60);
  const unlockMin = Math.floor(diary.unlockSec / 60);

  if (!diary.unlocked) {
    const remaining = remainingMinutes(diary.focusedSec, diary.unlockSec);
    const unit = remaining === 1 ? "minute" : "minutes";

    return (
      <InsetGroup className="text-muted-foreground opacity-70">
        <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
          <div className="flex items-center gap-2">
            <Lock className="size-3.5" strokeWidth={1.75} />
            <p className="text-sm">{TITLE}</p>
          </div>
          <p className="text-sm tabular-nums">
            {focusedMin} / {unlockMin} mins
          </p>
          <p className="text-sm">
            Work {remaining} more {unit} to unlock {TITLE}
          </p>
        </div>
      </InsetGroup>
    );
  }

  if (diary.entry) {
    return (
      <InsetGroup>
        <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
          <p className="text-sm text-muted-foreground">{TITLE}</p>
          <blockquote
            className={cn(
              "border-l-2 border-border/80 pl-4 text-sm leading-relaxed",
              "whitespace-pre-wrap text-foreground/90",
            )}
          >
            {diary.entry.content}
          </blockquote>
        </div>
      </InsetGroup>
    );
  }

  return (
    <InsetGroup>
      <div className="flex flex-col gap-4 px-5 py-5 sm:px-6">
        <p className="text-sm text-muted-foreground">{TITLE}</p>
        <FocusDiaryForm />
      </div>
    </InsetGroup>
  );
}
