import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RoomView } from "@/components/rooms/room-view";
import { SquadRoomView } from "@/components/squads/squad-room-view";
import { getRoomPage } from "@/features/rooms/get-room-page";
import { evaluateSquadHealth } from "@/features/squads/actions";
import { getSessionUser, requireUser } from "@/lib/auth/session";

type RoomPageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: RoomPageProps): Promise<Metadata> {
  const user = await getSessionUser();
  const { slug } = await params;

  if (!user) {
    return { title: "Focus Space" };
  }

  const page = await getRoomPage(slug, user.id);

  if (!page) {
    return { title: "Not found · Focus Space" };
  }

  const name = page.kind === "squad" ? page.dojo.room.name : page.room.name;

  return { title: `${name} · Focus Space` };
}

export default async function RoomPage({ params }: RoomPageProps) {
  const user = await requireUser();
  const { slug } = await params;
  const page = await getRoomPage(slug, user.id);

  if (!page) {
    notFound();
  }

  if (page.kind === "squad") {
    const health = await evaluateSquadHealth(page.dojo.room.id);
    const oath =
      health?.status === "FROZEN"
        ? { slackerId: health.slackerId }
        : null;

    return (
      <SquadRoomView
        room={page.dojo.room}
        memberships={page.dojo.memberships}
        messages={page.dojo.messages}
        viewerId={user.id}
        oath={oath}
      />
    );
  }

  return (
    <RoomView
      initial={page.room}
      isCreator={page.room.createdById === user.id}
      viewerId={user.id}
    />
  );
}
