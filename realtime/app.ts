import type { IncomingMessage, ServerResponse, Server as HttpServer } from "node:http";
import { createServer } from "node:http";

import { Server } from "socket.io";

import { focusingUserIdsAmong } from "@/features/focus/repository";
import type {
  ClientToServerEvents,
  FeedCommentPayload,
  FeedNewCommentPayload,
  FeedNewPostPayload,
  FeedPostPayload,
  FeedUpdateMetricsPayload,
  InterServerEvents,
  MatchSuccessPayload,
  PartnerStartedFocusPayload,
  PresenceMember,
  RoomNewMessagePayload,
  ServerToClientEvents,
  SocketData,
  UserSignalEvent,
  UserSignalPayload,
} from "@/lib/realtime/events";
import {
  isFeedSignalEvent,
  isUserSignalEvent,
  socketChannelName,
  socketRoomName,
  socketUserName,
} from "@/lib/realtime/events";

import { createAuthMiddleware } from "./auth";
import { authorizeChannelJoin } from "./authorize-channel";
import { authorizeRoomJoin } from "./authorize-room";
import { PresenceStore } from "./presence";

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];

    req.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw.length === 0 ? {} : JSON.parse(raw));
      } catch {
        reject(new Error("INVALID_JSON"));
      }
    });
    req.on("error", reject);
  });
}

function isAuthorizedSignal(req: IncomingMessage): boolean {
  const secret = process.env.AUTH_SECRET;
  const header = req.headers.authorization;

  if (!secret || secret.length < 32 || !header?.startsWith("Bearer ")) {
    return false;
  }

  return header.slice("Bearer ".length) === secret;
}

function emitUserSignal(
  io: Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >,
  targetUserId: string,
  event: UserSignalEvent,
  payload?: UserSignalPayload,
): void {
  if (event === "match:success") {
    if (payload && isMatchSuccessPayload(payload)) {
      io.to(socketUserName(targetUserId)).emit("match:success", payload);
    }

    return;
  }

  if (event === "squad:partner_started_focus") {
    const partnerName = isPartnerStartedFocusPayload(payload)
      ? payload.partnerName
      : "Your squad partner";
    io.to(socketUserName(targetUserId)).emit("squad:partner_started_focus", {
      partnerName,
    });
    return;
  }

  if (event === "squad:disbanded") {
    io.to(socketUserName(targetUserId)).emit("squad:disbanded");
    return;
  }

  io.to(socketUserName(targetUserId)).emit(event);
}

function isMatchSuccessPayload(
  payload: UserSignalPayload | undefined,
): payload is MatchSuccessPayload {
  return (
    payload !== undefined &&
    "squadId" in payload &&
    payload.squadId.length > 0 &&
    payload.slug.length > 0
  );
}

function isPartnerStartedFocusPayload(
  payload: UserSignalPayload | undefined,
): payload is PartnerStartedFocusPayload {
  return (
    payload !== undefined &&
    "partnerName" in payload &&
    payload.partnerName.length > 0
  );
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function asFiniteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function asFeedPostPayload(value: unknown): FeedPostPayload | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Record<string, unknown>;
  const id = asNonEmptyString(record["id"]);

  if (!id) {
    return null;
  }

  return {
    id,
    title: typeof record["title"] === "string" ? record["title"] : null,
    content: typeof record["content"] === "string" ? record["content"] : "",
    imageUrls: asStringArray(record["imageUrls"]),
    createdAt:
      typeof record["createdAt"] === "string" ? record["createdAt"] : "",
    authorId:
      typeof record["authorId"] === "string" ? record["authorId"] : "",
    authorUsername:
      typeof record["authorUsername"] === "string"
        ? record["authorUsername"]
        : "",
    authorAvatarUrl:
      typeof record["authorAvatarUrl"] === "string"
        ? record["authorAvatarUrl"]
        : null,
    authorPetSpecies:
      typeof record["authorPetSpecies"] === "string"
        ? record["authorPetSpecies"]
        : null,
    commentCount: asFiniteNumber(record["commentCount"]) ?? 0,
    viewCount: asFiniteNumber(record["viewCount"]) ?? 0,
    likeCount: asFiniteNumber(record["likeCount"]) ?? 0,
    viewerLiked: record["viewerLiked"] === true,
    isFeynman: record["isFeynman"] === true,
    tags: asStringArray(record["tags"]),
  };
}

function asFeedCommentPayload(value: unknown): FeedCommentPayload | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Record<string, unknown>;
  const id = asNonEmptyString(record["id"]);

  if (!id) {
    return null;
  }

  return {
    id,
    content: typeof record["content"] === "string" ? record["content"] : "",
    createdAt:
      typeof record["createdAt"] === "string" ? record["createdAt"] : "",
    authorId:
      typeof record["authorId"] === "string" ? record["authorId"] : "",
    authorUsername:
      typeof record["authorUsername"] === "string"
        ? record["authorUsername"]
        : "",
    authorAvatarUrl:
      typeof record["authorAvatarUrl"] === "string"
        ? record["authorAvatarUrl"]
        : null,
    authorPetSpecies:
      typeof record["authorPetSpecies"] === "string"
        ? record["authorPetSpecies"]
        : null,
    parentId:
      typeof record["parentId"] === "string" ? record["parentId"] : null,
    upvoteCount: asFiniteNumber(record["upvoteCount"]) ?? 0,
  };
}

function asRoomMessagePayload(value: unknown): RoomNewMessagePayload | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Record<string, unknown>;
  const id = asNonEmptyString(record["id"]);
  const roomId = asNonEmptyString(record["roomId"]);
  const content = typeof record["content"] === "string" ? record["content"] : null;
  const createdAt =
    typeof record["createdAt"] === "string" ? record["createdAt"] : null;
  const senderId = asNonEmptyString(record["senderId"]);
  const senderUsername = asNonEmptyString(record["senderUsername"]);
  const senderAvatarUrl =
    typeof record["senderAvatarUrl"] === "string"
      ? record["senderAvatarUrl"]
      : null;
  const author =
    record["author"] && typeof record["author"] === "object"
      ? (record["author"] as Record<string, unknown>)
      : null;

  if (
    !id ||
    !roomId ||
    !content ||
    !createdAt ||
    !senderId ||
    !senderUsername ||
    !author ||
    typeof author["id"] !== "string" ||
    typeof author["username"] !== "string"
  ) {
    return null;
  }

  const reply =
    record["replyTo"] && typeof record["replyTo"] === "object"
      ? (record["replyTo"] as Record<string, unknown>)
      : null;
  const replyId = reply ? asNonEmptyString(reply["id"]) : null;
  const replyContent =
    reply && typeof reply["content"] === "string" ? reply["content"] : null;
  const replySenderId = reply ? asNonEmptyString(reply["senderId"]) : null;
  const replySenderUsername = reply
    ? asNonEmptyString(reply["senderUsername"])
    : null;

  if (
    reply &&
    (!replyId || !replyContent || !replySenderId || !replySenderUsername)
  ) {
    return null;
  }

  return {
    id,
    roomId,
    content,
    createdAt,
    senderId,
    senderUsername,
    senderAvatarUrl,
    author: {
      id: author["id"],
      username: author["username"],
      avatarUrl:
        typeof author["avatarUrl"] === "string" ? author["avatarUrl"] : null,
    },
    replyTo:
      reply && replyId && replyContent && replySenderId && replySenderUsername
        ? {
            id: replyId,
            content: replyContent,
            senderId: replySenderId,
            senderUsername: replySenderUsername,
            senderAvatarUrl:
              typeof reply["senderAvatarUrl"] === "string"
                ? reply["senderAvatarUrl"]
                : null,
          }
        : null,
  };
}

function emitFeedSignal(
  io: Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >,
  channelId: string,
  event: "feed:new_post" | "feed:update_metrics" | "feed:new_comment",
  record: Record<string, unknown>,
): boolean {
  const room = socketChannelName(channelId);

  if (event === "feed:new_post") {
    const post = asFeedPostPayload(record["post"]);

    if (!post) {
      return false;
    }

    const payload: FeedNewPostPayload = { channelId, post };
    io.to(room).emit("feed:new_post", payload);
    return true;
  }

  if (event === "feed:update_metrics") {
    const postId = asNonEmptyString(record["postId"]);

    if (!postId) {
      return false;
    }

    const payload: FeedUpdateMetricsPayload = {
      channelId,
      postId,
      likesCount: asFiniteNumber(record["likesCount"]),
      viewsCount: asFiniteNumber(record["viewsCount"]),
    };
    io.to(room).emit("feed:update_metrics", payload);
    return true;
  }

  const postId = asNonEmptyString(record["postId"]);
  const commentsCount = asFiniteNumber(record["commentsCount"]);
  const newComment = asFeedCommentPayload(record["newComment"]);

  if (!postId || commentsCount === undefined || !newComment) {
    return false;
  }

  const payload: FeedNewCommentPayload = {
    channelId,
    postId,
    commentsCount,
    newComment,
  };
  io.to(room).emit("feed:new_comment", payload);
  return true;
}

async function handleHttpSignal(
  req: IncomingMessage,
  res: ServerResponse,
  io: Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >,
): Promise<void> {
  if (!isAuthorizedSignal(req)) {
    res.writeHead(401, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: false, error: "UNAUTHORIZED" }));
    return;
  }

  try {
    const body = await readJsonBody(req);
    const record =
      body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const targetUserId = record["targetUserId"];
    const event = record["event"];
    const roomId = record["roomId"];

    if (event === "squad:invalidate") {
      if (typeof roomId !== "string" || roomId.length === 0) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "INVALID_TARGET" }));
        return;
      }

      io.to(socketRoomName(roomId)).emit("squad:invalidated", roomId);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (event === "channel:invalidate") {
      const channelId = record["channelId"];

      if (typeof channelId !== "string" || channelId.length === 0) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "INVALID_TARGET" }));
        return;
      }

      io.to(socketChannelName(channelId)).emit(
        "channel:invalidated",
        channelId,
      );
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (event === "room:new_message") {
      if (typeof roomId !== "string" || roomId.length === 0) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "INVALID_TARGET" }));
        return;
      }

      const message = asRoomMessagePayload(record["message"]);

      if (!message) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "INVALID_EVENT" }));
        return;
      }

      io.to(socketRoomName(roomId)).emit("room:new_message", message);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (typeof event === "string" && isFeedSignalEvent(event)) {
      const channelId = record["channelId"];

      if (typeof channelId !== "string" || channelId.length === 0) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "INVALID_TARGET" }));
        return;
      }

      if (!emitFeedSignal(io, channelId, event, record)) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "INVALID_EVENT" }));
        return;
      }

      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (typeof targetUserId !== "string" || targetUserId.length === 0) {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: "INVALID_TARGET" }));
      return;
    }

    if (typeof event !== "string" || !isUserSignalEvent(event)) {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: "INVALID_EVENT" }));
      return;
    }

    const squadId = record["squadId"];
    const slug = record["slug"];
    const matchPayload =
      event === "match:success" &&
      typeof squadId === "string" &&
      squadId.length > 0 &&
      typeof slug === "string" &&
      slug.length > 0
        ? { squadId, slug }
        : undefined;
    const partnerName = asNonEmptyString(record["partnerName"]);
    const partnerPayload =
      event === "squad:partner_started_focus"
        ? { partnerName: partnerName ?? "Your squad partner" }
        : undefined;

    emitUserSignal(io, targetUserId, event, matchPayload ?? partnerPayload);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
  } catch {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: false, error: "INVALID_JSON" }));
  }
}

async function membersWithFocusStatus(
  members: PresenceMember[],
): Promise<PresenceMember[]> {
  const focusing = await focusingUserIdsAmong(
    members.map((member) => member.userId),
  );

  return members.map((member) => ({
    ...member,
    status: focusing.has(member.userId) ? "FOCUSING" : "IDLE",
  }));
}

export type RealtimeApp = {
  httpServer: HttpServer;
  io: Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >;
  presence: PresenceStore;
  close: () => Promise<void>;
};

export function createRealtimeApp(options?: {
  corsOrigin?: string | string[];
}): RealtimeApp {
  const corsOrigin = options?.corsOrigin ?? [
    "http://localhost:3000",
    "http://localhost:3002",
  ];
  const ioHolder: {
    io?: Server<
      ClientToServerEvents,
      ServerToClientEvents,
      InterServerEvents,
      SocketData
    >;
  } = {};

  const httpServer = createServer((req, res) => {
    if (req.method === "POST" && req.url === "/signal") {
      const current = ioHolder.io;

      if (!current) {
        res.writeHead(503, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "NOT_READY" }));
        return;
      }

      void handleHttpSignal(req, res, current);
      return;
    }

    res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
    res.end("Focus Space realtime\n");
  });

  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >(httpServer, {
    cors: {
      origin: corsOrigin,
      credentials: true,
    },
  });

  ioHolder.io = io;

  const presence = new PresenceStore();

  io.use(createAuthMiddleware());

  io.on("connection", (socket) => {
    const user = socket.data.user;
    void socket.join(socketUserName(user.id));

    socket.on("user:signal", (payload) => {
      const targetUserId = payload?.targetUserId;
      const event = payload?.event;

      if (!targetUserId || typeof targetUserId !== "string") {
        return;
      }

      if (typeof event !== "string" || !isUserSignalEvent(event)) {
        return;
      }

      emitUserSignal(io, targetUserId, event);
    });

    socket.on("room:join", async (payload, ack) => {
      const roomId = payload?.roomId;

      if (!roomId || typeof roomId !== "string") {
        ack?.({ ok: false, error: "ROOM_NOT_FOUND" });
        return;
      }

      const authz = await authorizeRoomJoin(roomId, user.id);

      if (!authz.ok) {
        ack?.({ ok: false, error: authz.error });
        return;
      }

      const leftRoomIds = presence.evictUserFromOtherRooms(user.id, roomId);

      for (const oldRoomId of leftRoomIds) {
        await socket.leave(socketRoomName(oldRoomId));
        const leftover = await membersWithFocusStatus(
          presence.list(oldRoomId),
        );
        io.to(socketRoomName(oldRoomId)).emit("room:presence", {
          roomId: oldRoomId,
          members: leftover,
        });
      }

      await socket.join(socketRoomName(roomId));
      const members = await membersWithFocusStatus(
        presence.join(roomId, socket.id, user),
      );

      socket.emit("room:joined", { roomId, members });
      socket
        .to(socketRoomName(roomId))
        .emit("room:presence", { roomId, members });
      ack?.({ ok: true, roomId, members });
    });

    socket.on("room:leave", async (payload, ack) => {
      const roomId = payload?.roomId;

      if (!roomId || typeof roomId !== "string") {
        ack?.({ ok: false, error: "ROOM_NOT_FOUND" });
        return;
      }

      await socket.leave(socketRoomName(roomId));
      const members = await membersWithFocusStatus(
        presence.leave(roomId, socket.id, user.id),
      );

      socket.emit("room:left", { roomId });
      socket
        .to(socketRoomName(roomId))
        .emit("room:presence", { roomId, members });
      ack?.({ ok: true, roomId });
    });

    socket.on("channel:join", async (channelId, ack) => {
      if (!channelId || typeof channelId !== "string") {
        ack?.({ ok: false, error: "CHANNEL_NOT_FOUND" });
        return;
      }

      const authz = await authorizeChannelJoin(channelId);

      if (!authz.ok) {
        ack?.({ ok: false, error: authz.error });
        return;
      }

      await socket.join(socketChannelName(channelId));
      ack?.({ ok: true, channelId });
    });

    socket.on("channel:leave", async (channelId, ack) => {
      if (!channelId || typeof channelId !== "string") {
        ack?.({ ok: false, error: "CHANNEL_NOT_FOUND" });
        return;
      }

      await socket.leave(socketChannelName(channelId));
      ack?.({ ok: true, channelId });
    });

    socket.on("channel:invalidate", (channelId) => {
      if (!channelId || typeof channelId !== "string") {
        return;
      }

      const name = socketChannelName(channelId);

      if (!socket.rooms.has(name)) {
        return;
      }

      socket.to(name).emit("channel:invalidated", channelId);
    });

    socket.on("squad:invalidate", (roomId) => {
      if (!roomId || typeof roomId !== "string") {
        return;
      }

      const name = socketRoomName(roomId);

      if (!socket.rooms.has(name)) {
        return;
      }

      socket.to(name).emit("squad:invalidated", roomId);
    });

    socket.on("disconnect", () => {
      const touched = presence.disconnect(socket.id, user.id);

      void (async () => {
        for (const roomId of touched) {
          const members = await membersWithFocusStatus(presence.list(roomId));
          io.to(socketRoomName(roomId)).emit("room:presence", {
            roomId,
            members,
          });
        }
      })();
    });
  });

  return {
    httpServer,
    io,
    presence,
    close: async () => {
      await new Promise<void>((resolve) => {
        io.close(() => resolve());
      });

      if (httpServer.listening) {
        await new Promise<void>((resolve, reject) => {
          httpServer.close((error) => (error ? reject(error) : resolve()));
        });
      }
    },
  };
}
