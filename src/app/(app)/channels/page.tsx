import type { Metadata } from "next";
import { Lock } from "lucide-react";

import { ChannelsList } from "@/components/channels/channels-list";
import { CreateChannelSheet } from "@/components/channels/create-channel-sheet";
import { PageHeader } from "@/components/layout/page-header";
import { InsetGroup } from "@/components/ui/inset-group";
import { getFocusAnalytics } from "@/features/focus/load-analytics";
import { getChannelsPage } from "@/features/channels/get-channels";
import {
  CHANNEL_CREATOR_FOCUS_MINUTES,
  focusMinutesFromSec,
  isTrustedChannelCreator,
} from "@/features/rooms/trust";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Channels · Focus Space" };

export default async function ChannelsPage() {
  const user = await requireUser();
  const [page, analytics] = await Promise.all([
    getChannelsPage(user.id),
    getFocusAnalytics(user.id),
  ]);

  const trusted = isTrustedChannelCreator(analytics.totalSec);
  const canCreate = trusted && page.ownedCount < 1;
  const focusedHours = Math.floor(focusMinutesFromSec(analytics.totalSec) / 60);
  const requiredHours = CHANNEL_CREATOR_FOCUS_MINUTES / 60;
  const isEmpty =
    page.following.length === 0 && page.discover.length === 0;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8">
      <PageHeader
        title="Channels"
        subtitle="Quiet posts. One channel each."
        action={canCreate ? <CreateChannelSheet /> : null}
      />

      {!trusted ? (
        <InsetGroup>
          <div className="flex items-start gap-3 px-4 py-4">
            <Lock
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              strokeWidth={1.75}
            />
            <p className="text-sm leading-relaxed text-muted-foreground">
              Focus {requiredHours}h to unlock your channel. Current:{" "}
              <span className="tabular-nums text-foreground">
                {focusedHours}h
              </span>
            </p>
          </div>
        </InsetGroup>
      ) : null}

      {trusted && page.ownedCount >= 1 ? (
        <p className="px-1 text-sm text-muted-foreground">
          You already have your one channel.
        </p>
      ) : null}

      {isEmpty ? (
        <ChannelsList channels={[]} />
      ) : (
        <div className="flex flex-col gap-8">
          <section className="flex flex-col gap-3">
            <h2 className="px-1 text-sm font-medium text-muted-foreground">
              Following
            </h2>
            <ChannelsList
              channels={page.following}
              empty="You're not following anyone."
            />
          </section>

          {page.discover.length > 0 ? (
            <>
              <div aria-hidden className="mx-1 h-px bg-border" />
              <section className="flex flex-col gap-3">
                <h2 className="px-1 text-sm font-medium text-muted-foreground">
                  Discover
                </h2>
                <ChannelsList
                  channels={page.discover}
                  showSubscriberCount
                />
              </section>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
