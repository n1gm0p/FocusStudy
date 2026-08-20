"use client";

import { io, type Socket } from "socket.io-client";

import {
  REALTIME_DEFAULT_PORT,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from "@/lib/realtime/events";

export function realtimeUrl(): string {
  return (
    process.env["NEXT_PUBLIC_REALTIME_URL"] ??
    `http://localhost:${REALTIME_DEFAULT_PORT}`
  );
}

export type FocusRealtimeSocket = Socket<
  ServerToClientEvents,
  ClientToServerEvents
>;

export type ConnectRealtimeOptions = {
  /** Realtime HTTP origin, e.g. http://localhost:3001 */
  url: string;
  /**
   * Optional Auth.js session JWE for non-cookie environments (tests).
   * Browsers should rely on httpOnly cookies withCredentials instead.
   */
  token?: string;
};

/**
 * Browser / test helper — does not invent identity; the server decrypts
 * the Auth.js session cookie (or optional token) and rejects otherwise.
 */
export function connectRealtime(
  options: ConnectRealtimeOptions,
): FocusRealtimeSocket {
  const socket: FocusRealtimeSocket = io(options.url, {
    autoConnect: false,
    withCredentials: true,
    transports: ["websocket", "polling"],
    auth: options.token ? { token: options.token } : undefined,
    forceNew: true,
  });

  return socket;
}
