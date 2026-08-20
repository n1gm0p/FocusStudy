"use client";

import { useEffect, useRef } from "react";

import {
  acquireRealtimeSocket,
  releaseRealtimeSocket,
} from "@/lib/realtime/browser-socket";
import type { FocusRealtimeSocket } from "@/lib/realtime/client";
import type { RoomNewMessagePayload } from "@/lib/realtime/events";

/**
 * Squad dojo socket: transient presence via room:join plus chat invalidation.
 * Postgres remains the source of truth for membership and messages.
 */
export function useSquadSocket(
  roomId: string,
  onPresence: () => void,
  onNewMessage: (payload: RoomNewMessagePayload) => void,
): {
  announcePresence: () => void;
} {
  const socketRef = useRef<FocusRealtimeSocket | null>(null);
  const onPresenceRef = useRef(onPresence);
  const onMessageRef = useRef(onNewMessage);

  useEffect(() => {
    onPresenceRef.current = onPresence;
    onMessageRef.current = onNewMessage;
  }, [onPresence, onNewMessage]);

  useEffect(() => {
    const socket = acquireRealtimeSocket();
    socketRef.current = socket;

    const onJoined = () => {
      onPresenceRef.current();
    };
    const onPresenceEvent = () => {
      onPresenceRef.current();
    };
    const onMessage = (payload: RoomNewMessagePayload) => {
      if (payload.roomId === roomId) {
        onMessageRef.current(payload);
      }
    };
    const join = () => {
      socket.emit("room:join", { roomId });
    };

    socket.on("room:joined", onJoined);
    socket.on("room:presence", onPresenceEvent);
    socket.on("room:new_message", onMessage);
    socket.on("connect", join);

    if (socket.connected) {
      join();
    }

    return () => {
      socket.off("room:joined", onJoined);
      socket.off("room:presence", onPresenceEvent);
      socket.off("room:new_message", onMessage);
      socket.off("connect", join);
      socket.emit("room:leave", { roomId });
      socketRef.current = null;
      releaseRealtimeSocket();
    };
  }, [roomId]);

  return {
    announcePresence: () => {
      socketRef.current?.emit("room:join", { roomId });
    },
  };
}
