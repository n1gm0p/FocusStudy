/**
 * In-memory transient presence for Socket.IO rooms.
 * Not a source of truth — PostgreSQL RoomParticipant remains durable membership.
 */

import type { PresenceMember } from "@/lib/realtime/events";

type SocketPresence = {
  userId: string;
  username: string;
  socketIds: Set<string>;
};

type RoomPresence = Map<string, SocketPresence>;

export class PresenceStore {
  private rooms = new Map<string, RoomPresence>();

  /**
   * Bind a socket to a room. Enforces one user → one room:
   * the user is removed from every other room first.
   */
  join(
    roomId: string,
    socketId: string,
    user: { id: string; username: string },
  ): PresenceMember[] {
    this.evictUserFromOtherRooms(user.id, roomId);

    let room = this.rooms.get(roomId);

    if (!room) {
      room = new Map();
      this.rooms.set(roomId, room);
    }

    const existing = room.get(user.id);

    if (existing) {
      existing.socketIds.add(socketId);
      existing.username = user.username;
    } else {
      room.set(user.id, {
        userId: user.id,
        username: user.username,
        socketIds: new Set([socketId]),
      });
    }

    return this.list(roomId);
  }

  /** Remove one socket from a room; drop user when no sockets remain. */
  leave(roomId: string, socketId: string, userId: string): PresenceMember[] {
    const room = this.rooms.get(roomId);

    if (!room) {
      return [];
    }

    const existing = room.get(userId);

    if (!existing) {
      return this.list(roomId);
    }

    existing.socketIds.delete(socketId);

    if (existing.socketIds.size === 0) {
      room.delete(userId);
    }

    if (room.size === 0) {
      this.rooms.delete(roomId);
    }

    return this.list(roomId);
  }

  /** Drop a socket from every room (disconnect). */
  disconnect(socketId: string, userId: string): string[] {
    const touched: string[] = [];

    for (const roomId of [...this.rooms.keys()]) {
      const before = this.rooms.get(roomId)?.has(userId) ?? false;
      this.leave(roomId, socketId, userId);

      if (before) {
        touched.push(roomId);
      }
    }

    return touched;
  }

  list(roomId: string): PresenceMember[] {
    const room = this.rooms.get(roomId);

    if (!room) {
      return [];
    }

    return [...room.values()]
      .map((member) => ({
        userId: member.userId,
        username: member.username,
        status: "IDLE" as const,
      }))
      .sort((a, b) => a.username.localeCompare(b.username));
  }

  /** Drop the user from every room except `keepRoomId`. */
  evictUserFromOtherRooms(userId: string, keepRoomId: string): string[] {
    const left: string[] = [];

    for (const roomId of [...this.rooms.keys()]) {
      if (roomId === keepRoomId) {
        continue;
      }

      const room = this.rooms.get(roomId);

      if (!room?.has(userId)) {
        continue;
      }

      room.delete(userId);

      if (room.size === 0) {
        this.rooms.delete(roomId);
      }

      left.push(roomId);
    }

    return left;
  }

  roomsForSocket(socketId: string, userId: string): string[] {
    const result: string[] = [];

    for (const [roomId, room] of this.rooms) {
      const member = room.get(userId);
      if (member?.socketIds.has(socketId)) {
        result.push(roomId);
      }
    }

    return result;
  }
}
