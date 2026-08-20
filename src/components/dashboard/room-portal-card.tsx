import Link from "next/link";

import { Button } from "@/components/ui/button";

export type RoomPortalData = {
  slug: string;
  name: string;
  participantCount: number;
};

export function RoomPortalCard({ room }: { room: RoomPortalData }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{room.name}</p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {room.participantCount}{" "}
          {room.participantCount === 1 ? "member" : "members"}
        </p>
      </div>
      <Button asChild size="cta">
        <Link href={`/rooms/${room.slug}`}>Enter Room</Link>
      </Button>
    </div>
  );
}
