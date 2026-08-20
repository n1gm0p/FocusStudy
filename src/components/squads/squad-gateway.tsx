import Link from "next/link";

import { Button } from "@/components/ui/button";
import type { SquadHomeRoom } from "@/features/squads/get-dojo";

export function SquadGateway({ room }: { room: SquadHomeRoom }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <p className="font-heading text-base font-medium tracking-tight">
          {room.name}
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          You are bound to a Squad. Accountability requires presence.
        </p>
      </div>
      <Button asChild size="cta">
        <Link href={`/rooms/${room.slug}`}>Enter Squad Dojo</Link>
      </Button>
    </div>
  );
}
