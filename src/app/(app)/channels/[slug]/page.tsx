import { notFound, redirect } from "next/navigation";

import { findChannelBySlug } from "@/features/channels/repository";
import { channelHref } from "@/features/channels/schema";
import { requireUser } from "@/lib/auth/session";

type LegacyChannelPageProps = {
  params: Promise<{ slug: string }>;
};

export default async function LegacyChannelPage({
  params,
}: LegacyChannelPageProps) {
  await requireUser();
  const { slug } = await params;
  const channel = await findChannelBySlug(slug.trim().toLowerCase());

  if (!channel) {
    notFound();
  }

  redirect(channelHref(channel.handle));
}
