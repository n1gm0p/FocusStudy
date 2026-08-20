import Link from "next/link";

import { FocusAvatar } from "@/components/ui/focus-avatar";
import type { RoomLeaderboardEntry } from "@/features/leaderboard/get-leaderboard";
import { formatFocusDuration } from "@/lib/duration";
import { cn } from "@/lib/utils";

export function RoomLeaderboard({
  entries,
}: {
  entries: RoomLeaderboardEntry[];
}) {
  return (
    <ol className="flex flex-col gap-1">
      {entries.map((entry) => {
        const top = entry.rank <= 3;

        return (
          <li
            key={entry.roomId}
            className="flex items-center gap-3 rounded-2xl px-3 py-3"
          >
            <span
              className={cn(
                "w-8 shrink-0 pl-1 text-sm tabular-nums",
                top ? "text-foreground" : "text-muted-foreground",
              )}
            >
              #{entry.rank}
            </span>

            <FocusAvatar
              avatarUrl={entry.creator?.avatarUrl ?? null}
              petSpecies={null}
              size="sm"
            />

            <div className="min-w-0 flex-1">
              <Link
                href={`/rooms/${entry.slug}`}
                className="block truncate text-sm text-foreground hover:underline"
              >
                {entry.name}
              </Link>
              <p className="text-[11px] text-muted-foreground">
                {entry.participantCount} members
              </p>
            </div>

            <p
              className={cn(
                "shrink-0 text-sm tabular-nums",
                top ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {formatFocusDuration(entry.focusedSec)}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

