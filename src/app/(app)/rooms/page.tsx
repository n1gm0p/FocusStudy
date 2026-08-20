import { PageHeader } from "@/components/layout/page-header";
import { CreateRoomSheet } from "@/components/rooms/create-room-sheet";
import { RoomsList } from "@/components/rooms/rooms-list";
import { getFocusAnalytics } from "@/features/focus/load-analytics";
import { getRoomsList } from "@/features/rooms/get-rooms";
import {
  TRUSTED_CREATOR_FOCUS_MINUTES,
  focusMinutesFromSec,
  isTrustedRoomCreator,
} from "@/features/rooms/trust";
import { requireUser } from "@/lib/auth/session";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Rooms · Focus Space" };

export default async function RoomsPage() {
  const user = await requireUser();
  const [{ systemRooms, communityRooms }, analytics] = await Promise.all([
    getRoomsList(),
    getFocusAnalytics(user.id),
  ]);

  const trusted = isTrustedRoomCreator(analytics.totalSec);
  const focusedHours = Math.floor(focusMinutesFromSec(analytics.totalSec) / 60);
  const requiredHours = TRUSTED_CREATOR_FOCUS_MINUTES / 60;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8">
      <PageHeader
        title="Rooms"
        subtitle="Quiet body doubling. No chat."
        action={
          <CreateRoomSheet
            locked={!trusted}
            currentHours={focusedHours}
            requiredHours={requiredHours}
          />
        }
      />

      <RoomsList
        systemRooms={systemRooms}
        communityRooms={communityRooms}
      />
    </div>
  );
}
