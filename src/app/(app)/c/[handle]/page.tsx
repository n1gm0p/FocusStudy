import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ChannelFeed } from "@/components/channels/channel-feed";
import { DeleteChannelButton } from "@/components/channels/delete-channel-button";
import { ReportMenu } from "@/components/channels/report-menu";
import { SubscribeButton } from "@/components/channels/subscribe-button";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { InsetGroup } from "@/components/ui/inset-group";
import { getChannelPage } from "@/features/channels/get-channels";
import { formatSubscriberCount } from "@/features/channels/schema";
import { getPet } from "@/features/pet/repository";
import { findPublicUserByUsername } from "@/features/profile/repository";
import { isAdminEmail } from "@/lib/auth/admin";
import { requireUser } from "@/lib/auth/session";

type ChannelPageProps = {
  params: Promise<{ handle: string }>;
};

export async function generateMetadata({
  params,
}: ChannelPageProps): Promise<Metadata> {
  const { handle } = await params;
  const channel = await getChannelPage(handle, "");

  if (!channel) {
    return { title: "Not found · Focus Space" };
  }

  return { title: `#${channel.name} · Focus Space` };
}

export default async function ChannelPage({ params }: ChannelPageProps) {
  const user = await requireUser();
  const { handle } = await params;
  const [channel, pet, me] = await Promise.all([
    getChannelPage(handle, user.id),
    getPet(user.id),
    findPublicUserByUsername(user.username),
  ]);

  if (!channel) {
    notFound();
  }

  const isOwner = user.id === channel.creatorId;
  const subtitle = [
    `@${channel.handle}`,
    formatSubscriberCount(channel.subscriberCount),
    channel.description,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8">
      <div className="flex flex-col gap-3">
        <BackLink href="/channels">All channels</BackLink>
        <PageHeader
          title={`#${channel.name}`}
          subtitle={subtitle}
          action={
            isOwner ? null : (
              <div className="flex items-center gap-1">
                <SubscribeButton
                  channelId={channel.id}
                  initialSubscribed={channel.viewerSubscribed}
                />
                <ReportMenu type="channel" id={channel.id} />
              </div>
            )
          }
        />
      </div>

      <ChannelFeed
        channelId={channel.id}
        posts={channel.posts}
        avatarUrl={me?.avatarUrl ?? null}
        petSpecies={pet?.species ?? null}
        viewerId={user.id}
        channelOwnerId={channel.creatorId}
        canPost={isOwner}
        canModerate={isAdminEmail(user.email)}
      />

      {isOwner ? (
        <InsetGroup>
          <div className="flex flex-col gap-3 px-4 py-4">
            <p className="text-xs tracking-wide text-muted-foreground">
              Channel settings
            </p>
            <DeleteChannelButton channelId={channel.id} />
          </div>
        </InsetGroup>
      ) : null}
    </div>
  );
}
