"use client";

import { useState } from "react";

import { LiveFeed } from "@/components/channels/live-feed";
import { PostComposer } from "@/components/channels/post-composer";
import type { FeedPost } from "@/features/channels/get-channels";
import type { PetSpecies } from "@/generated/prisma/enums";
import { useChannelSocket } from "@/lib/realtime/use-channel-socket";
import { cn } from "@/lib/utils";

type FeedTab = "feed" | "feynman";

export function ChannelFeed({
  channelId,
  posts,
  avatarUrl,
  petSpecies,
  viewerId,
  channelOwnerId,
  canPost,
  canModerate,
}: {
  channelId: string;
  posts: FeedPost[];
  avatarUrl?: string | null;
  petSpecies: PetSpecies | null;
  viewerId: string;
  channelOwnerId: string;
  canPost: boolean;
  canModerate: boolean;
}) {
  const { invalidate } = useChannelSocket(channelId);
  const [tab, setTab] = useState<FeedTab>("feed");

  return (
    <div className="flex flex-col">
      {canPost ? (
        <PostComposer
          channelId={channelId}
          avatarUrl={avatarUrl}
          petSpecies={petSpecies}
          onInvalidate={invalidate}
        />
      ) : null}

      <div
        className={cn(
          "flex gap-1 rounded-full bg-muted/60 p-1",
          canPost ? "mt-5" : undefined,
        )}
        role="tablist"
        aria-label="Channel view"
      >
        <TabButton
          id="feed"
          current={tab}
          onSelect={setTab}
          label="Feed"
        />
        <TabButton
          id="feynman"
          current={tab}
          onSelect={setTab}
          label="Feynman Notes"
        />
      </div>

      <LiveFeed
        channelId={channelId}
        initialPosts={posts}
        viewerId={viewerId}
        channelOwnerId={channelOwnerId}
        tab={tab}
        onInvalidate={invalidate}
        canModerate={canModerate}
      />
    </div>
  );
}

function TabButton({
  id,
  current,
  onSelect,
  label,
}: {
  id: FeedTab;
  current: FeedTab;
  onSelect: (tab: FeedTab) => void;
  label: string;
}) {
  const selected = current === id;

  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={() => onSelect(id)}
      className={cn(
        "flex-1 rounded-full px-3 py-1.5 text-xs transition-colors",
        selected
          ? "bg-background text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}
