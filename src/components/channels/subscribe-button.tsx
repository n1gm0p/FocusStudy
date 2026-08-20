"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { toggleChannelSubscription } from "@/features/channels/actions";

export function SubscribeButton({
  channelId,
  initialSubscribed,
}: {
  channelId: string;
  initialSubscribed: boolean;
}) {
  const [subscribed, setSubscribed] = useState(initialSubscribed);
  const [seen, setSeen] = useState(initialSubscribed);

  if (initialSubscribed !== seen) {
    setSeen(initialSubscribed);
    setSubscribed(initialSubscribed);
  }

  function onClick() {
    const next = !subscribed;
    setSubscribed(next);

    const revert = () => {
      setSubscribed(!next);
    };

    void toggleChannelSubscription(channelId).then((result) => {
      if (!result.ok) {
        revert();
        return;
      }

      if (typeof result.subscribed === "boolean") {
        setSubscribed(result.subscribed);
      }
    }, revert);
  }

  return (
    <Button
      type="button"
      variant={subscribed ? "outline" : "default"}
      size="sm"
      aria-pressed={subscribed}
      onClick={onClick}
      className="rounded-full px-4"
    >
      {subscribed ? "Unsubscribe" : "Subscribe"}
    </Button>
  );
}
