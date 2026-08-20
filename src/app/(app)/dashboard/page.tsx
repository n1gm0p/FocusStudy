import type { Metadata } from "next";
import Link from "next/link";

import { FocusDiaryCard } from "@/components/dashboard/focus-diary-card";
import { TodayFocus } from "@/components/dashboard/today-focus";
import { WelcomeBanner } from "@/components/dashboard/welcome-banner";
import { getFocusOverview } from "@/features/focus/overview";
import { reconcileFocusingPresence } from "@/features/focus/repository";
import { readClientTimeZone } from "@/features/focus/read-timezone";
import { getUserPublicRoom } from "@/features/rooms/get-dashboard-room";
import { evaluateSquadHealth } from "@/features/squads/actions";
import { getUserSquadRoom } from "@/features/squads/get-dojo";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Home · Focus Space" };

function greetingFor(hour: number): string {
  if (hour < 12) {
    return "Good morning";
  }

  if (hour < 18) {
    return "Good afternoon";
  }

  return "Good evening";
}

export default async function DashboardPage() {
  const user = await requireUser();
  const now = new Date();
  const timeZone = await readClientTimeZone();
  await reconcileFocusingPresence(user.id);
  const [overview, squad, account] = await Promise.all([
    getFocusOverview(user.id, now, timeZone),
    getUserSquadRoom(user.id),
    prisma.user.findUnique({
      where: { id: user.id },
      select: { createdAt: true },
    }),
  ]);
  const room = squad ? null : await getUserPublicRoom(user.id);
  const health = squad ? await evaluateSquadHealth(squad.id) : null;
  const oath =
    health?.status === "FROZEN"
      ? { slackerId: health.slackerId }
      : null;
  const welcomeEligibleByAge = account?.createdAt
    ? now.getTime() - account.createdAt.getTime() <= 24 * 60 * 60 * 1000
    : false;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-10">
      <WelcomeBanner eligibleByAge={welcomeEligibleByAge} />

      <header className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">
          {now.toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </p>
        <h1 className="font-heading text-2xl font-medium tracking-tight">
          {greetingFor(now.getHours())},{" "}
          <Link
            href={`/u/${user.username}`}
            className="relative z-10 cursor-pointer underline-offset-4 transition-colors hover:text-muted-foreground hover:underline"
          >
            @{user.username}
          </Link>
        </h1>
      </header>

      <TodayFocus
        focusedSec={overview.focusedSecToday}
        streakDays={overview.streakDays}
        squad={squad}
        room={room}
        viewerId={user.id}
        oath={oath}
      />

      <FocusDiaryCard userId={user.id} timeZone={timeZone} />
    </div>
  );
}
