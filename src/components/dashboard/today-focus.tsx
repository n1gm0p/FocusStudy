import { RoomPortalCard } from "@/components/dashboard/room-portal-card";
import { SquadPortalCard } from "@/components/dashboard/squad-portal-card";
import { StartFocusButton } from "@/components/dashboard/start-focus-button";
import { SquadJudgment } from "@/components/squads/squad-judgment";
import { InsetGroup } from "@/components/ui/inset-group";
import type { DashboardRoomPortal } from "@/features/rooms/get-dashboard-room";
import type { SquadHomeRoom } from "@/features/squads/get-dojo";
import { formatFocusDuration } from "@/lib/duration";

export function TodayFocus({
  focusedSec,
  streakDays = 0,
  squad = null,
  room = null,
  viewerId,
  oath = null,
}: {
  focusedSec: number;
  streakDays?: number;
  squad?: SquadHomeRoom | null;
  room?: DashboardRoomPortal | null;
  viewerId: string;
  oath?: { slackerId: string | null } | null;
}) {
  const streakLabel =
    streakDays > 0
      ? `${streakDays} day${streakDays === 1 ? "" : "s"} streak`
      : null;

  return (
    <InsetGroup>
      <div className="flex flex-col gap-10 px-5 py-5 sm:px-6 sm:py-6">
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">Focused today</p>
          <p className="text-5xl font-medium tracking-tight tabular-nums sm:text-6xl">
            {formatFocusDuration(focusedSec)}
          </p>
          {streakLabel ? (
            <p className="text-sm text-muted-foreground">{streakLabel}</p>
          ) : focusedSec === 0 ? (
            <p className="text-sm text-muted-foreground">
              A quiet start. One session is enough.
            </p>
          ) : null}
        </div>

        {oath && squad ? (
          <SquadJudgment
            roomId={squad.id}
            isSlacker={oath.slackerId === viewerId}
          />
        ) : squad ? (
          <SquadPortalCard room={squad} />
        ) : room ? (
          <RoomPortalCard room={room} />
        ) : (
          <StartFocusButton />
        )}
      </div>
    </InsetGroup>
  );
}
