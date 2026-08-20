"use client";

import { useEffect, useRef } from "react";

import {
  acquireRealtimeSocket,
  releaseRealtimeSocket,
} from "@/lib/realtime/browser-socket";
import type {
  FeedNewCommentPayload,
  FeedNewPostPayload,
  FeedUpdateMetricsPayload,
} from "@/lib/realtime/events";

type FeedSocketHandlers = {
  onNewPost?: (payload: FeedNewPostPayload) => void;
  onUpdateMetrics?: (payload: FeedUpdateMetricsPayload) => void;
  onNewComment?: (payload: FeedNewCommentPayload) => void;
};

/**
 * Live channel-feed events. Room join stays in `useChannelSocket`;
 * this hook only listens. Postgres remains the source of truth.
 */
export function useFeedSocket(
  channelId: string,
  handlers: FeedSocketHandlers,
): void {
  const handlersRef = useRef(handlers);

  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    const socket = acquireRealtimeSocket();

    const onNewPost = (payload: FeedNewPostPayload) => {
      if (payload.channelId !== channelId) {
        return;
      }

      handlersRef.current.onNewPost?.(payload);
    };
    const onUpdateMetrics = (payload: FeedUpdateMetricsPayload) => {
      if (payload.channelId !== channelId) {
        return;
      }

      handlersRef.current.onUpdateMetrics?.(payload);
    };
    const onNewComment = (payload: FeedNewCommentPayload) => {
      if (payload.channelId !== channelId) {
        return;
      }

      handlersRef.current.onNewComment?.(payload);
    };

    socket.on("feed:new_post", onNewPost);
    socket.on("feed:update_metrics", onUpdateMetrics);
    socket.on("feed:new_comment", onNewComment);

    return () => {
      socket.off("feed:new_post", onNewPost);
      socket.off("feed:update_metrics", onUpdateMetrics);
      socket.off("feed:new_comment", onNewComment);
      releaseRealtimeSocket();
    };
  }, [channelId]);
}
