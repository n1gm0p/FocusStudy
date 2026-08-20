/**
 * Channel authorization for realtime join.
 * Any authenticated viewer may sit in the feed room; Postgres Channel row
 * must exist. Never trust a client-invented channelId.
 */

import { prisma } from "@/lib/prisma";

export type ChannelAuthResult =
  | { ok: true; channel: { id: string; slug: string } }
  | { ok: false; error: "CHANNEL_NOT_FOUND" };

export async function authorizeChannelJoin(
  channelId: string,
): Promise<ChannelAuthResult> {
  if (!channelId || typeof channelId !== "string") {
    return { ok: false, error: "CHANNEL_NOT_FOUND" };
  }

  const channel = await prisma.channel.findUnique({
    where: { id: channelId },
    select: { id: true, slug: true },
  });

  if (!channel) {
    return { ok: false, error: "CHANNEL_NOT_FOUND" };
  }

  return { ok: true, channel };
}
