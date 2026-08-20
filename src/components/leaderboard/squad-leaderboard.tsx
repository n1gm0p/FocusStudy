import { FocusAvatar } from "@/components/ui/focus-avatar";
import type { SquadLeaderboardEntry } from "@/features/leaderboard/get-leaderboard";
import { formatFocusDuration } from "@/lib/duration";
import { cn } from "@/lib/utils";

export function SquadLeaderboard({
  entries,
}: {
  entries: SquadLeaderboardEntry[];
}) {
  return (
    <ol className="flex flex-col gap-1">
      {entries.map((entry) => {
        const top = entry.rank <= 3;

        return (
          <li
            key={entry.roomId}
            className={cn(
              "flex items-center gap-3 rounded-2xl px-3 py-3",
              entry.isCurrentUserSquad && "border border-border bg-muted/50",
            )}
          >
            <span
              className={cn(
                "w-8 shrink-0 pl-1 text-sm tabular-nums",
                top ? "text-foreground" : "text-muted-foreground",
              )}
            >
              #{entry.rank}
            </span>

            <div className="flex shrink-0 -space-x-4">
              {entry.members.map((member, index) => (
                <FocusAvatar
                  key={member.userId}
                  avatarUrl={member.avatarUrl}
                  petSpecies={member.petSpecies}
                  size="sm"
                  className="relative isolate ring-2 ring-background"
                  style={{ zIndex: index + 1 }}
                />
              ))}
            </div>

            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "truncate text-sm",
                  top ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {entry.name}
              </p>
              {entry.isCurrentUserSquad ? (
                <p className="text-[11px] text-muted-foreground">Your Squad</p>
              ) : null}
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
