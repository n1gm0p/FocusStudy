# Focus Space realtime

Self-hosted Socket.IO process for **room presence**, **live channel feed payloads**, **personal inbox signals**, and **squad lifecycle events**.

PostgreSQL (via Next.js Server Actions) remains the durable source of truth for membership, posts, notifications, and reports. Socket.IO does not replace the database.

Contract source of truth: `src/lib/realtime/events.ts` (also summarized in `PROJECT_STATE.md` §2).

## Processes

| Process | Command | Default URL | Responsibility |
| ------- | ------- | ----------- | -------------- |
| Next.js | `npm run dev` / `npm start` | http://localhost:3000 | Pages, RSC, Server Actions, Auth.js, Prisma/PostgreSQL |
| Realtime | `npm run realtime:dev` / `npm run realtime:start` | http://localhost:3001 | Socket.IO rooms, presence, feed/user/squad signals, `POST /signal` |

```bash
# terminal 1
npm run dev

# terminal 2
npm run realtime:dev
```

## Environment

Shared with the app (required):

| Variable | Purpose |
| -------- | ------- |
| `AUTH_SECRET` | Decrypt Auth.js session JWE (min 32 chars); also Bearer secret for `/signal` |
| `DATABASE_URL` | Authorize room/channel join against PostgreSQL |

Realtime-specific (optional, defaults shown):

| Variable | Default | Purpose |
| -------- | ------- | ------- |
| `REALTIME_PORT` | `3001` | HTTP + Socket.IO listen port |
| `REALTIME_CORS_ORIGIN` | `http://localhost:3000` (also allows `:3002`) | Browser origin(s) with credentials |

Client apps use `NEXT_PUBLIC_REALTIME_URL` (default `http://localhost:3001`).

## Authentication

1. Browser connects with `withCredentials: true` so the Auth.js httpOnly cookie is sent.
2. Realtime middleware decrypts the JWE with `AUTH_SECRET`.
3. Identity comes only from the token (`sub` + `username`). Client-supplied `userId` is never trusted.
4. Handshake without a valid session is rejected (`UNAUTHORIZED`).

On connect, every socket joins the personal inbox room `user_${userId}`.

Tests may pass the same JWE via `handshake.auth.token` (see `connectRealtime({ token })`).

## HTTP bridge (`POST /signal`)

Server Actions call the realtime process with `Authorization: Bearer ${AUTH_SECRET}` to emit into a user inbox, squad room, or channel feed **without** embedding Socket.IO in Next.js.

Helpers: `signalUser`, `signalSquadInvalidate`, `signalRoomNewMessage`, `signalFeed`, `signalChannelInvalidate` in `src/lib/realtime/signal-user.ts`.

## Socket rooms

| Name helper | Format | Purpose |
| ----------- | ------ | ------- |
| `socketRoomName` | `room:{roomId}` | Public room or squad desk presence (+ squad chat) |
| `socketChannelName` | `channel_{channelId}` | Live feed viewers |
| `socketUserName` | `user_{userId}` | Personal inbox |

Presence is **in-memory** (`PresenceStore`). Disconnect removes the socket; reconnect must `room:join` / `channel:join` again. Membership truth stays in `RoomParticipant` / `SquadMembership`.

## Events

### Client → server

| Event | Payload | Notes |
| ----- | ------- | ----- |
| `room:join` | `{ roomId }` | Evicts user from other Socket.IO rooms first; rejects unauthorized rooms |
| `room:leave` | `{ roomId }` | Clears this socket from transient presence |
| `channel:join` | `channelId` | Authorize against channel; join feed room |
| `channel:leave` | `channelId` | Leave feed room |
| `channel:invalidate` | `channelId` | Cache fallback; server broadcasts `channel:invalidated` |
| `squad:invalidate` | `roomId` | Cache fallback; server broadcasts `squad:invalidated` |
| `user:signal` | `{ targetUserId, event }` | Whitelisted ping (`USER_SIGNAL_EVENTS`); prefer server `/signal` for product flows |

### Server → client — room presence & squad chat

| Event | Payload | Notes |
| ----- | ------- | ----- |
| `room:joined` | `{ roomId, members }` | Ack to joining socket; `members[].status` is `IDLE` \| `FOCUSING` |
| `room:left` | `{ roomId }` | Ack to leaving socket |
| `room:presence` | `{ roomId, members }` | Broadcast on join/leave/disconnect |
| `room:new_message` | `RoomNewMessagePayload` | Private squad chat message |

`RoomNewMessagePayload` includes `id`, `roomId`, `content`, `createdAt`, sender fields / `author`, and optional `replyTo`.

### Server → client — personal inbox (`user_${id}`)

| Event | Payload | Meaning |
| ----- | ------- | ------- |
| `notification:new` | _(empty)_ | Unread social / oath notification |
| `friend_request:updated` | _(empty)_ | Friend request UI refresh |
| `report:new` | _(empty)_ | Pending report for HQ shield |
| `match:success` | `{ squadId, slug }` | Mutual swipe → duo squad |
| `squad:partner_started_focus` | `{ partnerName }` | Partner started Deep Space |
| `squad:disbanded` | _(empty)_ | Partner left; squad destroyed → toast + `/dashboard` |

Whitelist: `USER_SIGNAL_EVENTS` in `src/lib/realtime/events.ts`.

### Server → client — channel feed (`channel_${id}`)

Live mutations are **payloads** (clients update UI without a full refetch when possible):

| Event | Payload | Meaning |
| ----- | ------- | ------- |
| `feed:new_post` | `{ channelId, post }` | Full serializable post; unshift if id is new |
| `feed:update_metrics` | `{ channelId, postId, likesCount?, viewsCount? }` | Like / view counters |
| `feed:new_comment` | `{ channelId, postId, commentsCount, newComment }` | New comment + count |

`channel:invalidated` / `squad:invalidated` remain as cache-bust fallbacks.

### Full event index

**Client → server:** `room:join`, `room:leave`, `channel:join`, `channel:leave`, `channel:invalidate`, `squad:invalidate`, `user:signal`

**Server → client:** `room:joined`, `room:left`, `room:presence`, `room:new_message`, `channel:invalidated`, `squad:invalidated`, `notification:new`, `friend_request:updated`, `report:new`, `match:success`, `squad:partner_started_focus`, `squad:disbanded`, `feed:new_post`, `feed:update_metrics`, `feed:new_comment`

## Client hooks

| Hook | File |
| ---- | ---- |
| `useRoomSocket` | `src/lib/realtime/use-room-socket.ts` |
| `useSquadSocket` | `src/lib/realtime/use-squad-socket.ts` |
| `useUserSocket` | `src/lib/realtime/use-user-socket.ts` |
| `useChannelSocket` | `src/lib/realtime/use-channel-socket.ts` |
| `useFeedSocket` | `src/lib/realtime/use-feed-socket.ts` |

Shared connection helpers: `connectRealtime`, `acquireRealtimeSocket` / `releaseRealtimeSocket`.

## Layout

```
realtime/
  server.ts           # process entry
  app.ts              # createRealtimeApp() + /signal
  auth.ts             # Auth.js session middleware
  authorize-room.ts   # PostgreSQL room gate
  authorize-channel.ts
  presence.ts         # transient PresenceStore
  *.test.ts

src/lib/realtime/
  events.ts           # shared contracts
  session-cookie.ts
  client.ts
  browser-socket.ts
  signal-user.ts      # Next → realtime HTTP bridge
  use-*-socket.ts     # React hooks
```

## Out of scope (still true)

Public room chat, typing indicators, reactions, DMs, Redis adapter, managed realtime vendors (Pusher / Ably / Firebase / Supabase Realtime).

Squads **do** have a private `RoomMessage` thread (`room:new_message`).

## Smoke tests

Requires seeded DB + `AUTH_SECRET` / `DATABASE_URL` in `.env`:

```bash
npm run test:realtime
```

Covers authenticated connect, unauthenticated reject, join/leave, disconnect cleanup, and multi-client presence.
