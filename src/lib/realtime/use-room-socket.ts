"use client";

import { useEffect, useRef } from "react";

import {
  acquireRealtimeSocket,
  releaseRealtimeSocket,
} from "@/lib/realtime/browser-socket";
import type { FocusRealtimeSocket } from "@/lib/realtime/client";

/**
 * Connects to the standalone Socket.IO process for transient room presence.
 * Persistent membership stays in Postgres (joinRoom / leaveRoom).
 * If the realtime process is down, the P0 room UI keeps working.
 */
export function useRoomSocket(
  roomId: string,
  onPresence: () => void,
): {
  announcePresence: () => void;
  leaveRealtime: () => void;
} {
  const socketRef = useRef<FocusRealtimeSocket | null>(null);
  const onPresenceRef = useRef(onPresence);

  useEffect(() => {
    onPresenceRef.current = onPresence;
  }, [onPresence]);

  useEffect(() => {
    const socket = acquireRealtimeSocket();
    socketRef.current = socket;

    const refresh = () => {
      onPresenceRef.current();
    };
    const join = () => {
      socket.emit("room:join", { roomId });
    };

    socket.on("room:joined", refresh);
    socket.on("room:presence", refresh);
    socket.on("room:left", refresh);
    socket.on("connect", join);

    if (socket.connected) {
      join();
    }

    return () => {
      socket.off("room:joined", refresh);
      socket.off("room:presence", refresh);
      socket.off("room:left", refresh);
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
    leaveRealtime: () => {
      socketRef.current?.emit("room:leave", { roomId });
    },
  };
}
