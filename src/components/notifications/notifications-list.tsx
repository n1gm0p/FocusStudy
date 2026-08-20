"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { EmptyState } from "@/components/layout/empty-state";
import { Button } from "@/components/ui/button";
import { InsetGroup } from "@/components/ui/inset-group";
import { markNotificationReadAction } from "@/features/notifications/actions";
import type { NotificationListItem } from "@/features/notifications/repository";
import {
  acceptFriendRequestAction,
  rejectFriendRequestAction,
} from "@/features/social/actions";
import { cn } from "@/lib/utils";

function notificationCopy(item: NotificationListItem): string {
  switch (item.type) {
    case "FRIEND_REQUEST":
      return "sent you a friend request";
    case "FRIEND_ACCEPTED":
      return "accepted your friend request";
    case "SQUAD_FROZEN_SLACKER":
      return "You broke the streak. Your squad is frozen pending judgment.";
    case "SQUAD_FROZEN_JUDGE":
      return "Your partner missed their focus goal. The squad is frozen. Await your judgment.";
    case "SQUAD_FORGIVEN":
      return "Your partner forgave you. You have 1 Grace Day. Do not let them down.";
    case "SQUAD_DISSOLVED":
      return "Your partner broke the contract. The squad has been dissolved.";
    case "SQUAD_PARTNER_DELETED":
      return "Your partner deleted their account. The squad is dissolved.";
    case "SQUAD_DISBANDED":
      return "Your partner has left the squad. The squad has been disbanded.";
    default:
      return "sent you a notification";
  }
}

function isStandaloneNotice(type: NotificationListItem["type"]): boolean {
  return (
    type === "SQUAD_FROZEN_SLACKER" ||
    type === "SQUAD_FROZEN_JUDGE" ||
    type === "SQUAD_FORGIVEN" ||
    type === "SQUAD_DISSOLVED" ||
    type === "SQUAD_PARTNER_DELETED" ||
    type === "SQUAD_DISBANDED"
  );
}

function formatWhen(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function NotificationRow({ item }: { item: NotificationListItem }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const unread = item.readAt === null;

  function refresh() {
    router.refresh();
  }

  function markRead() {
    if (!unread) {
      return;
    }

    startTransition(async () => {
      await markNotificationReadAction(item.id);
      refresh();
    });
  }

  function accept() {
    startTransition(async () => {
      await acceptFriendRequestAction(item.actor.username);
      refresh();
    });
  }

  function reject() {
    startTransition(async () => {
      await rejectFriendRequestAction(item.actor.username);
      refresh();
    });
  }

  return (
    <div
      className={cn(
        "relative flex flex-col gap-3 px-4 py-4",
        unread && "bg-muted/40",
      )}
    >
      <button
        type="button"
        className="flex w-full flex-col items-start gap-1 text-left"
        onClick={markRead}
        disabled={pending || !unread}
      >
        <p className="text-sm">
          {isStandaloneNotice(item.type) ? (
            <span className="text-muted-foreground">
              {notificationCopy(item)}
            </span>
          ) : (
            <>
              <Link
                href={`/u/${item.actor.username}`}
                className="font-medium underline-offset-4 hover:underline"
                onClick={(event) => event.stopPropagation()}
              >
                @{item.actor.username}
              </Link>{" "}
              <span className="text-muted-foreground">
                {notificationCopy(item)}
              </span>
            </>
          )}
        </p>
        <p className="text-xs text-muted-foreground">
          {formatWhen(item.createdAt)}
          {unread ? " · New" : null}
        </p>
      </button>

      {item.canRespond ? (
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            className="rounded-full"
            disabled={pending}
            onClick={accept}
          >
            Accept
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="rounded-full"
            disabled={pending}
            onClick={reject}
          >
            Reject
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function NotificationsList({
  items,
}: {
  items: NotificationListItem[];
}) {
  if (items.length === 0) {
    return <EmptyState>No notifications yet.</EmptyState>;
  }

  return (
    <InsetGroup>
      {items.map((item, index) => (
        <div key={item.id} className="relative">
          {index > 0 ? (
            <div
              aria-hidden
              className="absolute top-0 right-4 left-4 h-px bg-border"
            />
          ) : null}
          <NotificationRow item={item} />
        </div>
      ))}
    </InsetGroup>
  );
}
