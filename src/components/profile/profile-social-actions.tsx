"use client";

/* @refresh reset */

import { useRouter } from "next/navigation";
import { useSyncExternalStore, useTransition, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  acceptFriendRequestAction,
  followUserAction,
  rejectFriendRequestAction,
  sendFriendRequestAction,
  unfollowUserAction,
} from "@/features/social/actions";
import type { ViewerSocialRelation } from "@/features/social/relation";
import { useUserSocket } from "@/lib/realtime/use-user-socket";

type ProfileSocialActionsProps = {
  username: string;
  relation: ViewerSocialRelation;
};

const ROW = "flex h-11 w-full flex-row flex-nowrap items-stretch gap-2";
const ACTION =
  "h-11 min-w-0 flex-1 basis-0 shrink rounded-full px-3 text-sm sm:px-4";

function subscribeNoop(): () => void {
  return () => undefined;
}

function ActionsSkeleton() {
  return (
    <div className={ROW} aria-hidden>
      <div className="h-11 min-w-0 flex-1 basis-0 rounded-full bg-muted" />
      <div className="h-11 min-w-0 flex-1 basis-0 rounded-full bg-muted" />
    </div>
  );
}

export function ProfileSocialActions({
  username,
  relation,
}: ProfileSocialActionsProps) {
  // Server snapshot false, client snapshot true — identical first paint, no hydration skew.
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  useUserSocket({
    onFriendRequestUpdated: () => {
      router.refresh();
    },
  });

  function run(action: (username: string) => Promise<unknown>) {
    startTransition(async () => {
      await action(username);
      router.refresh();
    });
  }

  if (!mounted) {
    return <ActionsSkeleton />;
  }

  const followButton = (
    <Button
      type="button"
      variant={relation.isFollowing ? "outline" : "default"}
      disabled={pending}
      className={ACTION}
      onClick={() =>
        run(relation.isFollowing ? unfollowUserAction : followUserAction)
      }
    >
      {relation.isFollowing ? "Following" : "Follow"}
    </Button>
  );

  let secondary: ReactNode = null;

  if (relation.friendship === "none") {
    secondary = (
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        className={ACTION}
        onClick={() => run(sendFriendRequestAction)}
      >
        Add Friend
      </Button>
    );
  } else if (relation.friendship === "outgoing_pending") {
    secondary = (
      <Button type="button" variant="secondary" disabled className={ACTION}>
        Pending
      </Button>
    );
  } else if (relation.friendship === "incoming_pending") {
    secondary = (
      <div className="flex min-w-0 flex-1 basis-0 flex-row gap-2">
        <Button
          type="button"
          disabled={pending}
          className={ACTION}
          onClick={() => run(acceptFriendRequestAction)}
        >
          Accept
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          className={ACTION}
          onClick={() => run(rejectFriendRequestAction)}
        >
          Reject
        </Button>
      </div>
    );
  } else if (relation.friendship === "friends") {
    secondary = (
      <Button type="button" variant="secondary" disabled className={ACTION}>
        Friends
      </Button>
    );
  }

  return (
    <div className={ROW}>
      {followButton}
      {secondary}
    </div>
  );
}
