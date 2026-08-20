import "dotenv/config";

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { encode } from "next-auth/jwt";
import { io, type Socket } from "socket.io-client";

import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "@/lib/realtime/events";
import { sessionCookieName } from "@/lib/realtime/session-cookie";
import { prisma } from "@/lib/prisma";

import { createRealtimeApp, type RealtimeApp } from "./app";

type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

async function mintSessionToken(user: {
  id: string;
  username: string;
}): Promise<string> {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET required for realtime smoke tests");
  }

  const token = await encode({
    token: {
      sub: user.id,
      username: user.username,
    },
    secret,
    salt: sessionCookieName(),
    maxAge: 60 * 60,
  });

  if (!token) {
    throw new Error("Failed to encode session token");
  }

  return token;
}

function connectClient(url: string, token?: string): Promise<TestSocket> {
  return new Promise((resolve, reject) => {
    const socket: TestSocket = io(url, {
      autoConnect: false,
      transports: ["websocket"],
      auth: token ? { token } : undefined,
    });

    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error("connect timeout"));
    }, 5000);

    socket.on("connect", () => {
      clearTimeout(timer);
      resolve(socket);
    });

    socket.on("connect_error", (error) => {
      clearTimeout(timer);
      reject(error);
    });

    socket.connect();
  });
}

function expectConnectError(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket: TestSocket = io(url, {
      autoConnect: false,
      transports: ["websocket"],
    });

    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error("expected connect_error"));
    }, 5000);

    socket.on("connect", () => {
      clearTimeout(timer);
      socket.disconnect();
      reject(new Error("unauthenticated client should not connect"));
    });

    socket.on("connect_error", (error) => {
      clearTimeout(timer);
      socket.disconnect();
      resolve(error.message);
    });

    socket.connect();
  });
}

function waitFor(
  predicate: () => boolean,
  timeoutMs = 2000,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const started = Date.now();

    const tick = () => {
      if (predicate()) {
        resolve();
        return;
      }

      if (Date.now() - started > timeoutMs) {
        reject(new Error("waitFor timeout"));
        return;
      }

      setTimeout(tick, 10);
    };

    tick();
  });
}

describe("Realtime foundation smoke", () => {
  let app: RealtimeApp;
  let baseUrl: string;
  let roomId: string;
  let channelId: string;
  let userA: { id: string; username: string };
  let userB: { id: string; username: string };

  before(async () => {
    if (!process.env.AUTH_SECRET || !process.env.DATABASE_URL) {
      throw new Error("AUTH_SECRET and DATABASE_URL required");
    }

    const room = await prisma.room.findFirst({
      select: { id: true },
      orderBy: { name: "asc" },
    });

    if (!room) {
      throw new Error("Seed at least one room before realtime smoke tests");
    }

    roomId = room.id;

    const users = await prisma.user.findMany({
      take: 2,
      select: { id: true, username: true },
      orderBy: { createdAt: "asc" },
    });

    if (users.length < 2) {
      throw new Error("Need at least two users (run db:seed)");
    }

    userA = users[0]!;
    userB = users[1]!;

    const channel = await prisma.channel.findFirst({
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });

    if (channel) {
      channelId = channel.id;
    } else {
      const handle = `rt-feed-${Date.now().toString(36)}`;
      const created = await prisma.channel.create({
        data: {
          slug: handle,
          handle,
          name: "rt-feed",
          creatorId: userA.id,
        },
        select: { id: true },
      });
      channelId = created.id;
    }

    app = createRealtimeApp({ corsOrigin: "http://localhost:3000" });

    await new Promise<void>((resolve) => {
      app.httpServer.listen(0, "127.0.0.1", () => resolve());
    });

    const address = app.httpServer.address();

    if (!address || typeof address === "string") {
      throw new Error("Failed to bind realtime test server");
    }

    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it("1. authenticated client connects", async () => {
    const token = await mintSessionToken(userA);
    const socket = await connectClient(baseUrl, token);
    assert.equal(socket.connected, true);
    socket.disconnect();
  });

  it("2. unauthenticated client rejected", async () => {
    const message = await expectConnectError(baseUrl);
    assert.match(message, /UNAUTHORIZED/i);
  });

  it("3. user joins room", async () => {
    const token = await mintSessionToken(userA);
    const socket = await connectClient(baseUrl, token);

    const result = await new Promise<{
      ok: boolean;
      roomId?: string;
      error?: string;
    }>((resolve) => {
      socket.emit("room:join", { roomId }, (ack) => resolve(ack));
    });

    assert.equal(result.ok, true);
    assert.equal(result.roomId, roomId);
    socket.disconnect();
  });

  it("rejects join for unknown room", async () => {
    const token = await mintSessionToken(userA);
    const socket = await connectClient(baseUrl, token);

    const result = await new Promise<{ ok: boolean; error?: string }>(
      (resolve) => {
        socket.emit(
          "room:join",
          { roomId: "does-not-exist" },
          (ack) => resolve(ack),
        );
      },
    );

    assert.equal(result.ok, false);
    assert.equal(result.error, "ROOM_NOT_FOUND");
    socket.disconnect();
  });

  it("4. user leaves room", async () => {
    const token = await mintSessionToken(userA);
    const socket = await connectClient(baseUrl, token);

    await new Promise((resolve) => {
      socket.emit("room:join", { roomId }, resolve);
    });

    const left = await new Promise<{ ok: boolean }>((resolve) => {
      socket.emit("room:leave", { roomId }, (ack) => resolve(ack));
    });

    assert.equal(left.ok, true);
    assert.deepEqual(app.presence.list(roomId), []);
    socket.disconnect();
  });

  it("5. disconnect cleans transient presence", async () => {
    const token = await mintSessionToken(userA);
    const socket = await connectClient(baseUrl, token);

    await new Promise((resolve) => {
      socket.emit("room:join", { roomId }, resolve);
    });

    assert.equal(app.presence.list(roomId).length, 1);

    await new Promise<void>((resolve) => {
      socket.on("disconnect", () => resolve());
      socket.disconnect();
    });

    // Server disconnect handler may land after the client event.
    await waitFor(() => app.presence.list(roomId).length === 0);
    assert.equal(app.presence.list(roomId).length, 0);
  });

  it("6. two clients in same room receive presence", async () => {
    const tokenA = await mintSessionToken(userA);
    const tokenB = await mintSessionToken(userB);
    const socketA = await connectClient(baseUrl, tokenA);
    const socketB = await connectClient(baseUrl, tokenB);

    const presenceOnA = new Promise<{
      roomId: string;
      members: { userId: string }[];
    }>((resolve) => {
      socketA.on("room:presence", (payload) => resolve(payload));
    });

    await new Promise((resolve) => {
      socketA.emit("room:join", { roomId }, resolve);
    });

    await new Promise((resolve) => {
      socketB.emit("room:join", { roomId }, resolve);
    });

    const payload = await presenceOnA;
    assert.equal(payload.roomId, roomId);
    assert.equal(payload.members.length, 2);

    const ids = payload.members.map((m) => m.userId).sort();
    assert.deepEqual(ids, [userA.id, userB.id].sort());

    socketA.disconnect();
    socketB.disconnect();
  });

  it("channel invalidate pings other viewers", async () => {
    const tokenA = await mintSessionToken(userA);
    const tokenB = await mintSessionToken(userB);
    const socketA = await connectClient(baseUrl, tokenA);
    const socketB = await connectClient(baseUrl, tokenB);

    const joinedA = await new Promise<{ ok: boolean }>((resolve) => {
      socketA.emit("channel:join", channelId, (ack) => resolve(ack));
    });
    const joinedB = await new Promise<{ ok: boolean }>((resolve) => {
      socketB.emit("channel:join", channelId, (ack) => resolve(ack));
    });

    assert.equal(joinedA.ok, true);
    assert.equal(joinedB.ok, true);

    const pinged = new Promise<string>((resolve) => {
      socketB.on("channel:invalidated", (id) => resolve(id));
    });

    socketA.emit("channel:invalidate", channelId);
    assert.equal(await pinged, channelId);

    socketA.disconnect();
    socketB.disconnect();
  });

  it("user signal reaches the target inbox", async () => {
    const tokenA = await mintSessionToken(userA);
    const tokenB = await mintSessionToken(userB);
    const socketA = await connectClient(baseUrl, tokenA);
    const socketB = await connectClient(baseUrl, tokenB);
    await new Promise((resolve) => setTimeout(resolve, 50));

    const pinged = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("user signal timeout")),
        2000,
      );
      socketB.on("friend_request:updated", () => {
        clearTimeout(timer);
        resolve();
      });
    });

    socketA.emit("user:signal", {
      targetUserId: userB.id,
      event: "friend_request:updated",
    });

    await pinged;
    socketA.disconnect();
    socketB.disconnect();
  });

  it("HTTP feed:new_post reaches channel room", async () => {
    const tokenB = await mintSessionToken(userB);
    const socketB = await connectClient(baseUrl, tokenB);
    const joinedB = await new Promise<{ ok: boolean }>((resolve) => {
      socketB.emit("channel:join", channelId, (ack) => resolve(ack));
    });

    assert.equal(joinedB.ok, true);

    const received = new Promise<{ post: { id: string } }>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("feed:new_post timeout")),
        2000,
      );
      socketB.on("feed:new_post", (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });

    const secret = process.env.AUTH_SECRET;
    const response = await fetch(`${baseUrl}/signal`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({
        event: "feed:new_post",
        channelId,
        post: {
          id: "rt-feed-post",
          title: null,
          content: "live",
          imageUrls: [],
          createdAt: new Date().toISOString(),
          authorId: userA.id,
          authorUsername: userA.username,
          authorAvatarUrl: null,
          authorPetSpecies: null,
          commentCount: 0,
          viewCount: 0,
          likeCount: 0,
          viewerLiked: false,
          isFeynman: false,
          tags: ["Admissions"],
        },
      }),
    });

    assert.equal(response.ok, true);
    const payload = await received;
    assert.equal(payload.post.id, "rt-feed-post");
    socketB.disconnect();
  });
});
