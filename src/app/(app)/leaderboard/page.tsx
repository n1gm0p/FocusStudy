import type { Metadata } from "next";

import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { RoomLeaderboard } from "@/components/leaderboard/room-leaderboard";
import { SoloLeaderboard } from "@/components/leaderboard/solo-leaderboard";
import { SquadLeaderboard } from "@/components/leaderboard/squad-leaderboard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getTopRooms,
  getTopSoloUsers,
  getWeeklySquadLeaderboard,
} from "@/features/leaderboard/actions";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Leaderboard · Focus Space" };

export default async function LeaderboardPage() {
  const user = await requireUser();
  const [squadEntries, roomEntries, soloEntries] = await Promise.all([
    getWeeklySquadLeaderboard(user.id),
    getTopRooms(),
    getTopSoloUsers(),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8">
      <PageHeader
        title="Global Rankings"
        subtitle="The relentless pursuit of excellence. Weekly cycle."
      />

      <Tabs defaultValue="squads">
        <TabsList className="mb-8 grid w-full grid-cols-3">
          <TabsTrigger value="squads">Top Squads</TabsTrigger>
          <TabsTrigger value="rooms">Top Rooms</TabsTrigger>
          <TabsTrigger value="solo">Lone Wolves</TabsTrigger>
        </TabsList>

        <TabsContent value="squads">
          {squadEntries.length === 0 ? (
            <EmptyState>No active squads this week.</EmptyState>
          ) : (
            <SquadLeaderboard entries={squadEntries} />
          )}
        </TabsContent>

        <TabsContent value="rooms">
          {roomEntries.length === 0 ? (
            <EmptyState>No active rooms this week.</EmptyState>
          ) : (
            <RoomLeaderboard entries={roomEntries} />
          )}
        </TabsContent>

        <TabsContent value="solo">
          {soloEntries.length === 0 ? (
            <EmptyState>No solo focus this week.</EmptyState>
          ) : (
            <SoloLeaderboard entries={soloEntries} />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
