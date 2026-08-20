import Link from "next/link";

import { EmptyState } from "@/components/layout/empty-state";
import { InsetGroup } from "@/components/ui/inset-group";
import type { ChannelListItem } from "@/features/channels/get-channels";
import {
  channelHref,
  formatSubscriberCount,
} from "@/features/channels/schema";

export function ChannelsList({
  channels,
  showSubscriberCount = false,
  empty,
}: {
  channels: ChannelListItem[];
  showSubscriberCount?: boolean;
  empty?: string;
}) {
  if (channels.length === 0) {
    return <EmptyState>{empty ?? "No channels yet."}</EmptyState>;
  }

  return (
    <InsetGroup>
      <ul>
        {channels.map((channel, index) => (
          <li key={channel.id} className="relative">
            {index > 0 ? (
              <div
                aria-hidden
                className="absolute top-0 right-4 left-4 h-px bg-border"
              />
            ) : null}
            <Link
              href={channelHref(channel.handle)}
              className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40 active:bg-muted/60"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-foreground">
                  #{channel.name}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  @{channel.handle}
                </p>
              </div>
              {showSubscriberCount ? (
                <p className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  {formatSubscriberCount(channel.subscriberCount)}
                </p>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </InsetGroup>
  );
}
