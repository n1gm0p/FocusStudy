import Link from "next/link";

import { FocusAvatar } from "@/components/ui/focus-avatar";
import { Button } from "@/components/ui/button";
import type { SquadHomeRoom } from "@/features/squads/get-dojo";

export function SquadPortalCard({ room }: { room: SquadHomeRoom }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <FocusAvatar avatarUrl={room.partner?.avatarUrl} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">
            {room.partner ? `@${room.partner.username}` : "Squad partner"}
          </p>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            {room.squadStatus}
          </p>
        </div>
      </div>
      <Button asChild size="cta">
        <Link href={`/rooms/${room.slug}`}>Enter War Room</Link>
      </Button>
    </div>
  );
}
