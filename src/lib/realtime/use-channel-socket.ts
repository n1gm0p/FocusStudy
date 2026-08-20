"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  acquireRealtimeSocket,
  releaseRealtimeSocket,
} from "@/lib/realtime/browser-socket";
import type { FocusRealtimeSocket } from "@/lib/realtime/client";

/**
 * Joins the channel Socket.IO room. Live post/metrics events are handled
 * by `useFeedSocket`; `channel:invalidated` remains a refresh fallback
 * (moderation, votes). If realtime is down, the feed still works locally.
 */
export function useChannelSocket(channelId: string): {
  invalidate: () => void;
  revision: number;
} {
  const router = useRouter();
  const [revision, setRevision] = useState(0);
  const socketRef = useRef<FocusRealtimeSocket | null>(null);
  const refreshRef = useRef(() => {
    router.refresh();
  });

  useEffect(() => {
    refreshRef.current = () => {
      router.refresh();
    };
  }, [router]);

  useEffect(() => {
    const socket = acquireRealtimeSocket();
    socketRef.current = socket;

    const onInvalidated = () => {
      refreshRef.current();
      setRevision((value) => value + 1);
    };
    const join = () => {
      socket.emit("channel:join", channelId);
    };

    socket.on("channel:invalidated", onInvalidated);
    socket.on("connect", join);

    if (socket.connected) {
      join();
    }

    return () => {
      socket.off("channel:invalidated", onInvalidated);
      socket.off("connect", join);
      socket.emit("channel:leave", channelId);
      socketRef.current = null;
      releaseRealtimeSocket();
    };
  }, [channelId]);

  return {
    invalidate: () => {
      socketRef.current?.emit("channel:invalidate", channelId);
      setRevision((value) => value + 1);
    },
    revision,
  };
}
