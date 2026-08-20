"use server";

import { upsertOathNotification } from "@/features/notifications/repository";
import {
  dissolveSquadRoom,
  findSquadDeparture,
} from "@/features/squads/repository";
import { signOut } from "@/lib/auth";
import { requireUser } from "@/lib/auth/session";
import { signalSquadInvalidate, signalUser } from "@/lib/realtime/signal-user";

import { deleteUserById } from "./repository";

export async function deleteAccount(): Promise<void> {
  const user = await requireUser();
  const departure = await findSquadDeparture(user.id);

  if (departure) {
    await Promise.all(
      departure.partnerIds.map(async (partnerId) => {
        await upsertOathNotification({
          recipientId: partnerId,
          actorId: partnerId,
          type: "SQUAD_PARTNER_DELETED",
        });
        await signalUser(partnerId, "notification:new");
      }),
    );

    await signalSquadInvalidate(departure.roomId);
    await dissolveSquadRoom(departure.roomId);
  }

  await deleteUserById(user.id);
  await signOut({ redirectTo: "/" });
}
