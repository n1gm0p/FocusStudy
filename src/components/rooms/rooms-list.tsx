"use client";

import Link from "next/link";

import { EmptyState } from "@/components/layout/empty-state";
import { InsetGroup } from "@/components/ui/inset-group";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import type { RoomListItem } from "@/features/rooms/get-rooms";
import { cn } from "@/lib/utils";

function RoomRows({ rooms }: { rooms: RoomListItem[] }) {
  return (
    <InsetGroup>
      <ul>
        {rooms.map((room, index) => (
          <li key={room.id} className="relative">
            {index > 0 ? (
              <div
                aria-hidden
                className="absolute top-0 right-4 left-4 h-px bg-border"
              />
            ) : null}
            <Link
              href={`/rooms/${room.slug}`}
              className={cn(
                "flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-muted/40 active:bg-muted/60",
              )}
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="truncate text-sm text-foreground">{room.name}</p>
                {room.description ? (
                  <p className="truncate text-sm text-muted-foreground">
                    {room.description}
                  </p>
                ) : null}
              </div>
              <p className="shrink-0 text-sm tabular-nums text-muted-foreground">
                {room.participantCount}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </InsetGroup>
  );
}

export function RoomsList({
  systemRooms,
  communityRooms,
}: {
  systemRooms: RoomListItem[];
  communityRooms: RoomListItem[];
}) {
  return (
    <Tabs className="w-full" defaultValue="general">
      <TabsList className="w-full">
        <TabsTrigger value="general" className="flex-1">
          General
        </TabsTrigger>
        <TabsTrigger value="community" className="flex-1">
          Community
        </TabsTrigger>
      </TabsList>

      <TabsContent value="general">
        {systemRooms.length === 0 ? (
          <EmptyState>No general rooms yet.</EmptyState>
        ) : (
          <RoomRows rooms={systemRooms} />
        )}
      </TabsContent>

      <TabsContent value="community">
        {communityRooms.length === 0 ? (
          <EmptyState>
            No community rooms yet. Earn 54 hours of focus to create the first
            one!
          </EmptyState>
        ) : (
          <RoomRows rooms={communityRooms} />
        )}
      </TabsContent>
    </Tabs>
  );
}
