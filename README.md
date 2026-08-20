# Focus Space

Quiet productivity app for deep work: offline-first focus timer with **Deep Space** (Absolute Focus), body-doubling rooms, live channel feeds, pair matchmaking / squads with **Blood Oath** accountability, Elite Focus Diary, and HQ moderation.

**Product principle:** a productivity tool, not an engagement network. Less noise is better (Rule 60: if you can remove something without making the screen worse — remove it).

---

## Status

**V2 Release Candidate** — full product surface beyond the original P0 MVP.

| Area | Included |
| ---- | -------- |
| Core focus | Offline timer (Dexie → Postgres), pet/XP, analytics, Deep Space Absolute Focus, timezone-aware streak / diary unlock |
| Rooms & channels | Public body-doubling rooms, Proof of Work creators, live Socket.IO feeds |
| Matchmaking & squads | Mutual swipes → closed duo rooms, private squad chat, Blood Oath freeze / judgment |
| Retention | Elite Focus Diary (120 min/day), weekly leaderboard |
| Moderation | Reports, HQ panel (hide / warn / resolve), account deletion |
| Realtime | Self-hosted Socket.IO: presence, live feed payloads, personal inbox, squad lifecycle |

Still out of scope: public room chat, typing/reactions, DMs, OAuth, managed realtime vendors (Pusher/Ably/etc.), Redis adapter.

Canonical architecture map: [`PROJECT_STATE.md`](PROJECT_STATE.md).

---

## Stack

| Layer | Technology |
| ----- | ---------- |
| Framework | Next.js **16.3** (App Router), React **19** |
| Language | TypeScript (strict) |
| UI | Tailwind CSS 4, shadcn/ui, Lucide |
| Animation | Framer Motion |
| Database | PostgreSQL + Prisma **7** (`@prisma/adapter-pg`) |
| Auth | Auth.js v5 — credentials + JWT (30 days), passwords Argon2id |
| Validation | Zod 4 |
| Offline | Dexie (IndexedDB) + `localStorage` active session |
| Realtime | Self-hosted Socket.IO (`realtime/`) — presence, feed payloads, user/squad signals |
| PWA | Manifest + service worker for focus-shell routes |

---

## Architecture

```
UI (pages / components)
  → Server Actions (Zod → authorize → domain)
  → repository.ts (Prisma only here)
  → PostgreSQL          ← durable truth

Browser ──Socket.IO──► realtime/ process
  ← signals, live feed payloads, transient presence

Next.js Server Actions ──HTTP POST /signal──► realtime/
```

Next.js and realtime are **two processes**. PostgreSQL remains the source of truth for membership, sessions, posts, and reports.

| Path | Role |
| ---- | ---- |
| `src/app/` | Routes, layouts, API |
| `src/components/` | Presentation only |
| `src/features/<domain>/` | Domain logic |
| `src/features/<domain>/schema.ts` | Zod contracts |
| `src/features/<domain>/actions.ts` | Server mutations |
| `src/features/<domain>/repository.ts` | Prisma access |
| `src/lib/` | env, prisma, auth, Dexie, shared helpers |
| `src/lib/realtime/` | Shared event types + browser Socket.IO helpers |
| `realtime/` | Standalone Socket.IO server |
| `src/proxy.ts` | Auth.js route protection |
| `prisma/` | schema, migrations, seed |
| `public/` | Service worker (`sw.js`) |

Prisma Client is generated into `src/generated/prisma`.

---

## Product features

### 1. Focus timer & Deep Space

- Presets: Pomodoro (25 min), Deep Work (60 min), Custom (1–240 min); optional task name.
- Active session in `localStorage`; remaining time from wall-clock `endsAt` (throttled tabs cannot inflate XP).
- Finish path: Dexie first, then `saveFocusSessionAction` (`clientId` idempotency). Flush on mount / `online`.
- **XP** only for completed FOCUS: **1 XP ≈ 1 minute**, capped at **12 hours** completed FOCUS per UTC day.
- **Deep Space (Absolute Focus):** full-screen isolation, no pause; leaving the tab ruptures the session (no XP). Exit via confirmed X / Escape.

### 2. Offline-first focus shell

- Dexie DB `focus-space` for pending sessions; service worker caches `/focus`, `/focus/session`, `/focus/summary`.
- Dashboard / API / actions are not treated as offline personal pages.

### 3. Pet

- Species: Cat, Fox, Bear, Bunny (onboarding).
- Level = `floor(experience / 1000) + 1`.

### 4. Analytics (`/analytics`)

- Today / week / total, session count, average length, best day — completed FOCUS only, civil days via `focus-tz` cookie.

### 5. Rooms — body doubling

- System rooms from seed; join / leave; one public room membership per user.
- Presence: durable `RoomParticipant` + `User.focusingUntil`; Socket.IO `room:presence` for live peers.
- Custom public rooms: Proof of Work **54 hours** completed FOCUS.
- Closed squads are also `Room` rows (`isSquad: true`) and are hidden from the public list.

### 6. Channels & live feed

- Quiet posts (`Article`) and async comments — not a messenger.
- Routes: `/channels`, `/channels/[slug]`, feed by handle at `/c/[handle]` (no per-article deep route).
- Owner-only posts; optional Feynman Notes tab; likes / views / comments.
- Create a channel: **48 hours** completed FOCUS; **one channel per user**.
- Live mutations over Socket.IO: `feed:new_post`, `feed:update_metrics`, `feed:new_comment`.

### 7. Matchmaking & Squads (Blood Oath)

- Unlock: **3-day** completed-FOCUS streak (`/match` locked otherwise).
- Match profile + mutual like → closed duo squad; realtime `match:success`.
- Private squad chat (`RoomMessage`) + partner Deep Space signals.
- **Blood Oath:** if a member’s streak hits 0 (and today is not a grace day), the squad **freezes**. Partner judges: Forgive (same-day grace) or Break Contract (dissolve).
- Leave = full disband (room deleted; partner gets `squad:disbanded`).

### 8. Elite Focus Diary

- Unlocks after **120 minutes** (7200s) completed FOCUS today in the user’s `focus-tz` zone.
- One reflection per local day; archive at `/u/[username]/diary` (owner only).

### 9. Leaderboard (`/leaderboard`)

- Weekly tabs: Top Squads · Top Rooms · Lone Wolves (completed FOCUS since UTC Monday).

### 10. Social layer

- Follow / unfollow, friend requests, notifications, username search.
- Public profile `/u/[username]`: stats, activity grid, focusing-now, lists, channel link.

### 11. HQ moderation (`/hq-panel`)

- User reports on posts / comments / channels / users.
- Admin-only panel (`ADMIN_EMAIL`): hide content, warn user, resolve / reject.
- Non-admins get `notFound()` (no auth leak). Shield badge listens for `report:new`.

### 12. PWA

- Manifest + installable shell; offline focus-route caching.

---

## Routes

| URL | Purpose |
| --- | ------- |
| `/` | Landing |
| `/sign-in`, `/sign-up`, `/forgot-password`, `/new-password` | Auth |
| `/onboarding` | Rules + goal + pet |
| `/dashboard` | Home (squad / room portals, diary, start focus) |
| `/focus` → `/focus/session` → `/focus/summary` | Timer cycle |
| `/analytics` | Focus analytics |
| `/rooms`, `/rooms/[slug]` | Public rooms (or squad desk when slug is a squad) |
| `/channels`, `/channels/[slug]` | Channel discovery / slug entry |
| `/c/[handle]` | Channel feed by handle |
| `/match` | Matchmaking deck |
| `/leaderboard` | Weekly rankings |
| `/search`, `/notifications` | Search and inbox |
| `/hq-panel` | Admin moderation (secret) |
| `/u/[username]`, `/u/[username]/diary`, `/u/[username]/[list]` | Profile, diary, social lists |

**Bottom nav:** Home · Rooms · Channels · Profile.

---

## Realtime

Self-hosted Socket.IO on a separate process (`npm run realtime:dev`, default `:3001`). See [`realtime/README.md`](realtime/README.md).

Socket.IO is **not** presence-only. It carries:

| Category | Events (examples) |
| -------- | ----------------- |
| Room presence | `room:join` / `room:leave`, `room:presence`, `room:new_message` (squad chat) |
| Live feed | `feed:new_post`, `feed:update_metrics`, `feed:new_comment` |
| Personal inbox | `notification:new`, `friend_request:updated`, `report:new`, `match:success` |
| Squad lifecycle | `squad:partner_started_focus`, `squad:disbanded`, `squad:invalidated` |

Server Actions notify sockets via HTTP `POST /signal` (Bearer `AUTH_SECRET`) without embedding Socket.IO in Next.js.

---

## Data model (Prisma) — summary

- **User** — account, onboarding, avatar, `focusingUntil`, warnings
- **FocusSession** — timer truth (`clientId` unique)
- **DailyReflection** — Elite Diary (`userId` + local date unique)
- **Room**, **RoomParticipant** — public rooms / squad rooms; one room membership per user
- **SquadMembership**, **RoomMessage** — duo membership + private chat
- **MatchProfile**, **Swipe** — matchmaking
- **Channel**, **Article**, **Comment**, likes/views — feed
- **Follow**, **Friendship**, **Notification** — social graph
- **Report** — moderation queue
- **Pet** — companion XP

---

## Domains in `src/features/`

| Domain | Responsibility |
| ------ | -------------- |
| `auth` | Sign-up / sign-in / sign-out / password reset |
| `onboarding` | Goal + pet + manifesto gate |
| `focus` | Sessions, sync, analytics, streak, presence, Deep Space rules |
| `pet` | XP / levels |
| `rooms` | Public rooms, 54h PoW, presence helpers |
| `channels` | Channels, posts, comments, 48h PoW, feed moderation helpers |
| `profile` | Public profile and customization |
| `social` | Follow / friends |
| `notifications` | Notification list |
| `search` | User / post search |
| `squads` | Duo rooms, chat, Blood Oath, leave/disband |
| `matchmaking` | Profiles, swipes, mutual match |
| `leaderboard` | Weekly squad / room / solo rankings |
| `diary` | Elite Focus Diary |
| `reports` | User reports + HQ actions |
| `account` | Permanent account deletion |

---

## Local setup

### Requirements

- Node.js 20+
- PostgreSQL

### 1. Environment

Copy `.env.example` → `.env`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/focus_space?schema=public"
AUTH_SECRET=""          # npx auth secret
AUTH_TRUST_HOST="true"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
REALTIME_PORT="3001"
REALTIME_CORS_ORIGIN="http://localhost:3000"
NEXT_PUBLIC_REALTIME_URL="http://localhost:3001"
ADMIN_EMAIL="dev@focusspace.local"
```

### 2. Install and database

```bash
npm install
npm run db:migrate
npm run db:seed
```

### 3. Run app + realtime

```bash
# terminal 1
npm run dev

# terminal 2
npm run realtime:dev
```

Open [http://localhost:3000](http://localhost:3000). Realtime listens on [http://localhost:3001](http://localhost:3001).

Smoke:

```bash
npm run test:realtime
```

### Dev account (seed)

| Field | Value |
| ----- | ----- |
| Email | `dev@focusspace.local` |
| Password | `focus1234` |
| Username | `dev` |

Seed grants enough completed FOCUS for the **54h** room trust gate and creates system rooms.

### Scripts

| Command | Purpose |
| ------- | ------- |
| `npm run dev` | Next.js (:3000) |
| `npm run build` / `npm start` | Production Next.js |
| `npm run realtime:dev` | Socket.IO (watch, :3001) |
| `npm run realtime:start` | Socket.IO (once) |
| `npm run test` | Unit + realtime smoke |
| `npm run test:realtime` | Realtime tests only |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Migrations (dev) |
| `npm run db:deploy` | Migrations (prod) |
| `npm run db:seed` | Seed (not for production) |
| `npm run db:studio` | Prisma Studio |

After code changes: **typecheck → lint → build**.

---

## UI philosophy

- iOS-like minimalism, generous whitespace
- One primary action per screen
- Mobile-first, keyboard accessible
- Respect `prefers-reduced-motion`
- No noisy dashboard cards for their own sake

---

## License / docs status

Internal Focus Space product. This README tracks the V2 Release Candidate as described in [`PROJECT_STATE.md`](PROJECT_STATE.md).
