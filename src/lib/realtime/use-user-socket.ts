"use client";

import { useEffect, useRef } from "react";

import {
  acquireRealtimeSocket,
  releaseRealtimeSocket,
} from "@/lib/realtime/browser-socket";
import type {
  MatchSuccessPayload,
  PartnerStartedFocusPayload,
} from "@/lib/realtime/events";

type UserSocketHandlers = {
  onNotificationNew?: () => void;
  onFriendRequestUpdated?: () => void;
  onReportNew?: () => void;
  onMatchSuccess?: (payload: MatchSuccessPayload) => void;
  onPartnerStartedFocus?: (payload: PartnerStartedFocusPayload) => void;
  onSquadDisbanded?: () => void;
};

/**
 * Connects to the user's private Socket.IO inbox (joined server-side).
 * Signals only — data still comes from Postgres via refresh / actions.
 */
export function useUserSocket(handlers: UserSocketHandlers): void {
  const handlersRef = useRef(handlers);

  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    const socket = acquireRealtimeSocket();

    const onNotificationNew = () => {
      handlersRef.current.onNotificationNew?.();
    };
    const onFriendRequestUpdated = () => {
      handlersRef.current.onFriendRequestUpdated?.();
    };
    const onReportNew = () => {
      handlersRef.current.onReportNew?.();
    };
    const onMatchSuccess = (payload: MatchSuccessPayload) => {
      handlersRef.current.onMatchSuccess?.(payload);
    };
    const onPartnerStartedFocus = (payload: PartnerStartedFocusPayload) => {
      handlersRef.current.onPartnerStartedFocus?.(payload);
    };
    const onSquadDisbanded = () => {
      handlersRef.current.onSquadDisbanded?.();
    };

    socket.on("notification:new", onNotificationNew);
    socket.on("friend_request:updated", onFriendRequestUpdated);
    socket.on("report:new", onReportNew);
    socket.on("match:success", onMatchSuccess);
    socket.on("squad:partner_started_focus", onPartnerStartedFocus);
    socket.on("squad:disbanded", onSquadDisbanded);

    return () => {
      socket.off("notification:new", onNotificationNew);
      socket.off("friend_request:updated", onFriendRequestUpdated);
      socket.off("report:new", onReportNew);
      socket.off("match:success", onMatchSuccess);
      socket.off("squad:partner_started_focus", onPartnerStartedFocus);
      socket.off("squad:disbanded", onSquadDisbanded);
      releaseRealtimeSocket();
    };
  }, []);
}
