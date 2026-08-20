import { signalUser } from "@/lib/realtime/signal-user";

import { listSquadPartnerUserIds } from "./repository";

/** Ephemeral inbox ping — not stored as a Notification row. */
export async function notifySquadPartnersStartedFocus(
  userId: string,
  partnerName: string,
): Promise<void> {
  const partnerIds = await listSquadPartnerUserIds(userId);

  await Promise.all(
    partnerIds.map((partnerId) =>
      signalUser(partnerId, "squad:partner_started_focus", { partnerName }),
    ),
  );
}
