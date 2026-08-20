# Focus Space — Project State Report (Exhaustive Codebase Map)

**Date:** 20 August 2026  
**Purpose:** Definitive architecture + code-level inventory (Squads, Realtime Feed, Hardcore Focus, Social, Moderation)  
**Stack:** Next.js 16.3 (App Router) · React 19 · TypeScript strict · Prisma 7 + PostgreSQL · Auth.js v5 (credentials + JWT, Argon2id) · Dexie · Socket.IO (standalone process) · Zod 4 · Tailwind 4 · Sonner toasts

Architecture: `UI → actions (Zod → authorize) → domain → Prisma`. Durable truth is PostgreSQL. Socket.IO carries **signals, live feed payloads, and transient presence**.

Workspace layout of note:

| Area | Path |
| ---- | ---- |
| App Router | `src/app/` |
| Features (domain) | `src/features/<domain>/` |
| UI | `src/components/` |
| Realtime process | `realtime/` |
| Shared Socket contracts | `src/lib/realtime/` |
| Prisma | `prisma/schema.prisma`, `prisma/migrations/`, `prisma/seed.ts` |
| Product rules | `.cursor/rules/focus-space.mdc`, `AGENTS.md` |

---

## 1. Core, Security & UI (P0)

### Offline timer

- Active session lives in `localStorage` (`focus-space:active-session`) via `src/features/focus/active-session.ts`.
- Remaining time is derived from wall-clock `endsAt`, so a throttled tab cannot inflate elapsed time.
- Pause stores `remainingSec` and clears `endsAt`; resume sets a new `endsAt`. Deep Space **cannot** pause (`pauseActiveFocus` / `resumeActiveFocus` no-op when `deepSpace`).
- `clientId` is a UUID generated at session start and reused across tabs (idempotent sync).

**Code map — active session**

| Path | Key exports |
| ---- | ----------- |
| `src/features/focus/active-session.ts` | `remainingSecOf`, `elapsedSecOf`, `startActiveFocus`, `pauseActiveFocus`, `resumeActiveFocus`, `breakDeepSpaceFocus`, `resetActiveFocus`, `subscribeActiveFocus`, `getActiveFocus`, `getNoActiveFocus`, `writeActiveFocus`, `clearActiveFocus` |
| Storage key | `focus-space:active-session` |

**Code map — UI / hooks**

| Path | Role |
| ---- | ---- |
| `src/components/focus/focus-setup.tsx` | `FocusSetup` — presets, Deep Space toggle, starts session → `/focus/session` |
| `src/components/focus/focus-timer.tsx` | `FocusTimer` — countdown, pause/end, Deep Space overlay, presence clear on unmount/`pagehide` |
| `src/components/focus/focus-session-bootstrap.tsx` | `FocusSessionBootstrap` — query-param bootstrap into active session |
| `src/components/focus/focus-summary.tsx` | `FocusSummary` — post-session summary (incl. offline local summary) |
| `src/components/focus/use-focus-sync.ts` | `useFocusSync` — flush pending Dexie rows on mount / `online` |
| `src/components/focus/sync-status.tsx` | `SyncStatus` — pending sync indicator |
| `src/components/dashboard/start-focus-button.tsx` | `StartFocusButton` → `/focus` (`goOfflineCapable` when offline) |
| `src/app/(focus)/focus/page.tsx` | Setup route |
| `src/app/(focus)/focus/session/page.tsx` | Timer route |
| `src/app/(focus)/focus/summary/page.tsx` | Summary route |
| `src/app/(focus)/layout.tsx` | Chrome-less focus shell (auth + onboarding gate) |

### IndexedDB → Postgres

- Dexie DB `focus-space`, table `focusSessions` (`src/lib/local-db.ts`).
- Finish path: write Dexie row (`syncedAt: 0`) first, then `saveFocusSessionAction`. Network failure leaves the row pending.
- Flush on mount / `online` (`use-focus-sync.ts`) with Web Locks (`focus-space-sync`, `focus-finish-lock` / `FOCUS_FINISH_LOCK`).
- Server maps Dexie `id` → Prisma `FocusSession.clientId` (`@unique`). Duplicate `clientId` returns `duplicate: true`, **no second XP**, and clears `focusingUntil`.

**Code map**

| Path | Key exports |
| ---- | ----------- |
| `src/lib/local-db.ts` | `localDb`, `LocalFocusSession` |
| `src/features/focus/sync.ts` | `persistLocalFocusSession`, `flushPendingFocusSessions`, `withFocusFinishLock`, `FOCUS_FINISH_LOCK` |
| `src/features/focus/actions.ts` | `saveFocusSessionAction`, `announceFocusing`, `clearFocusingPresence`, `getUserFocusingStatus` |
| `src/features/focus/local-summary.ts` | `writeLocalFocusSummary`, `getLocalFocusSummary`, … (key `focus-space:last-summary`) |
| `src/lib/offline-nav.ts` | `goOfflineCapable`, `isBrowserOffline` |
| `public/sw.js` | Service worker — caches `/focus`, `/focus/session`, `/focus/summary` shells |
| `src/components/pwa/pwa-provider.tsx` | `PwaProvider` — registers `/sw.js` in production |
| `src/app/manifest.ts` | Web app manifest |

### `startedAt` / `completedAt`

- Client sends `startedAt` as UTC ISO (Dexie epoch ms).
- `evaluateSessionTiming` (`src/features/focus/session-rules.ts`):
  - Clamp `elapsedSec` to `plannedSec` (1 min … 4 h).
  - Reject start in the future (> 5 min skew) or older than 24 h + skew.
  - `completedAtMs = startedAt + boundedElapsed * 1000`.
  - **Completed** iff `boundedElapsed >= plannedSec`. Abandoned sessions persist with `completedAt: null` (or room open row closed later).
- Repository: `completedAt = startedAt + elapsedSec` when completed; otherwise `null`.
- Room sessions may **update** an existing open FOCUS row for the same user+room instead of inserting (`createIncompleteRoomFocusSession` / `completeFocusSessionById` in `src/features/rooms/repository.ts`).

**Code map**

| Path | Key exports |
| ---- | ----------- |
| `src/features/focus/session-rules.ts` | `evaluateSessionTiming`, `SESSION_CLOCK_SKEW_MS`, `SESSION_MAX_AGE_MS`, `MAX_COMPLETED_FOCUS_SEC_PER_UTC_DAY`, `MAX_ELAPSED_SEC_PER_REQUEST`, `startOfUtcDay` |
| `src/features/focus/schema.ts` | `focusSessionSchema`, `activeFocusSchema`, `announceFocusingSchema`, `POMODORO_SEC`, `DEEP_WORK_SEC`, `MIN/MAX_PLANNED_SEC` |
| `src/features/focus/repository.ts` | `createFocusSession`, `recordFocusSessionWithXp`, `findFocusSessionByClientId`, … |

### Anti-farm XP

| Guard | Rule |
| ----- | ---- |
| Per-request cap | `elapsedSec ≤ plannedSec ≤ 4h` |
| Clock | No future start/end beyond 5 min skew; no bulk backdated rows older than 24 h |
| Completion | XP only for **completed FOCUS**; abandoned = 0 XP |
| Credit | `creditedSec = plannedSec` if completed, else 0. XP = `round(creditedSec / 60)` (1 XP / minute) via `focusSessionXp` |
| Daily cap | Max **12 hours** completed FOCUS credited per **UTC day** |
| Idempotency | Unique `clientId`; P2002 treated as duplicate |

Pet `experience` is a single integer; level = `floor(xp / 1000) + 1` (`src/features/pet/progress.ts` — `getPetProgress`, `focusSessionXp`). No second level column.

**Code map — pet**

| Path | Exports |
| ---- | ------- |
| `src/features/pet/repository.ts` | `getPet`, `addPetExperience`, `subtractPetExperience`, `PetSummaryData` |
| `src/features/pet/progress.ts` | `focusSessionXp`, `getPetProgress`, `PetProgress` |
| `src/components/pet/pet-avatar.tsx` | `PetAvatar`, `PetGlyph`, `companionCaption`, `SPECIES_LABEL` |

### Time zones (`focus-tz`)

- Cookie name: `focus-tz` (`src/features/focus/timezone.ts` — `TIMEZONE_COOKIE`).
- Client `TimezoneSync` writes `Intl` IANA zone (`path=/`, 1 year, `SameSite=Lax`).
- RSC reads via `readClientTimeZone()`; invalid/missing → **UTC**.
- Instants stay UTC in Postgres. Civil days (`YYYY-MM-DD`) for **dashboard “today”**, **streak**, **analytics**, and **Elite Diary unlock** use the cookie zone.

**Code map**

| Path | Key exports |
| ---- | ----------- |
| `src/features/focus/timezone.ts` | `focusDayIsoInTimeZone`, `startOfWeekIso`, `startOfZonedDay`, `zonedDayRange`, `resolveTimeZone`, … |
| `src/features/focus/read-timezone.ts` | `readClientTimeZone` |
| `src/components/focus/timezone-sync.tsx` | `TimezoneSync` (mounted in `src/app/layout.tsx`) |
| `src/features/focus/streak.ts` | `computeStreak`, `computeCurrentStreak`, `computeLongestStreak` |
| `src/features/focus/overview.ts` | `getFocusOverview` |
| `src/features/focus/analytics.ts` | `computeFocusAnalytics`, `FocusAnalytics`, … |
| `src/features/focus/load-analytics.ts` | `getFocusAnalytics` |

### Deep Space Focus (Absolute Focus)

Full-screen isolation mode (`DeepSpaceOverlay`, `z-[9999]`, pure black + optional `requestFullscreen`). Opt-in from focus setup, public rooms, and squad desk (`DeepSpaceToggle`).

- No pause. Chrome is blocked.
- Exit: semi-transparent **X** (top-right) + **Escape** → AlertDialog *“Exit Deep Space?”* → saves elapsed time via `abandonSession("leave")`, exits fullscreen, redirects to `/dashboard` for Deep Space.
- Leaving the tab (`visibilitychange` → hidden) **ruptures** the session: `deepSpaceBroken`, overlay “Focus ruptured”, **no XP**.
- `HoldToAbort` was removed; confirmation is AlertDialog-based.

**Code map**

| Path | Role |
| ---- | ---- |
| `src/components/focus/deep-space-overlay.tsx` | `DeepSpaceOverlay` — fullscreen enter/exit, Esc, AlertDialog |
| `src/components/focus/deep-space-toggle.tsx` | `DeepSpaceToggle` |
| `src/features/focus/deep-space-fullscreen.ts` | `enterDeepSpaceFullscreen`, `exitDeepSpaceFullscreen` |
| Wired from | `focus-setup.tsx`, `room-view.tsx`, `squad-room-view.tsx`, `focus-timer.tsx` |

### Public “Focusing now” presence

- Source of truth: `User.focusingUntil` (not a boolean `isFocusing`).
- Set: `announceFocusing` / `setUserFocusingUntil` / `beginRoomFocusSession`.
- Clear: `clearFocusingPresence`, `saveFocusSessionAction` (including duplicates), timer unmount/`pagehide` → `POST /api/focus/clear-presence`, dashboard `reconcileFocusingPresence`.
- Profile badge: `FocusingNowBadge` polls `getUserFocusingStatus`.

**Code map**

| Path | Exports |
| ---- | ------- |
| `src/features/focus/repository.ts` | `setUserFocusingUntil`, `clearUserFocusing`, `reconcileFocusingPresence`, `isUserFocusingNow`, `focusingUserIdsAmong`, `FOCUS_SESSION_STALE_MS` |
| `src/app/api/focus/clear-presence/route.ts` | `POST` — keepalive-friendly clear |
| `src/components/profile/focusing-now-badge.tsx` | `FocusingNowBadge` |

### Onboarding manifesto

`User.isOnboarded` (default `false`) is the durable gate. `(app)`, `(focus)`, and `(admin)` layouts call `isOnboardingComplete` and redirect to `/onboarding` until the user has accepted the rules, chosen a `FocusGoal`, and created a pet.

`OnboardingFlow` is five steps: three initiation screens (workspace, diary / Deep Space, Blood Oath), then goal, then companion (CAT / FOX / BEAR / BUNNY). `completeOnboarding` writes `isOnboarded: true`, the goal, and upserts `Pet`. Session middleware still gates `/onboarding`; public `/u/*` stays reachable before initiation.

**Code map**

| Path | Exports |
| ---- | ------- |
| `src/features/onboarding/actions.ts` | `completeOnboarding` |
| `src/features/onboarding/repository.ts` | `getOnboardingState`, `isOnboardingComplete`, `completeOnboardingRecord` |
| `src/features/onboarding/schema.ts` | `onboardingSchema`, `DEFAULT_PET_NAME` |
| `src/components/onboarding/onboarding-flow.tsx` | `OnboardingFlow` |
| `src/app/onboarding/page.tsx` | Onboarding route |

### Custom avatars (`<FocusAvatar>`)

- Profile photo is a compressed JPEG **data URL** (`src/lib/compress-image.ts` — `compressImageToAvatarDataUrl`: center-crop to 300×300). Stored on `User.avatarUrl`.
- When a photo is present, a `bg-black/40` veil sits over it and the pet glyph is overlaid **white**.
- Without a photo, the pet icon uses `text-foreground`. Used on profiles, feed, match cards, squad desks, and the leaderboard.

**Code map:** `src/components/ui/focus-avatar.tsx` — `FocusAvatar`; profile update via `updateAvatar` in `src/features/profile/actions.ts`.

### Auth & route protection

- Auth.js JWT, 30 days. Session copies `id`, `username`, `email` (`src/lib/auth/`, `src/lib/auth/config.ts`, `src/lib/auth/session.ts` — `requireUser`, `getSessionUser`).
- `src/proxy.ts` (Next middleware) gates dashboard, focus, rooms, channels, match, leaderboard, search, notifications, onboarding.
- **Not** in the matcher: `/`, `/u/*`, `/hq-panel`, `/sign-in`. Public profiles work logged-out. HQ uses `notFound()` instead of a sign-in redirect so the route does not leak.

**Auth actions** (`src/features/auth/actions.ts`): `signInAction`, `signUpAction`, `signOutAction`, `requestPasswordResetAction`, `resetPasswordAction`. Cross-check: signup rejects usernames that collide with channel handles (`isChannelHandleTaken`).

---

## 2. Realtime Engine (P1)

### Process

| Process | Command | Default |
| ------- | ------- | ------- |
| Next.js | `npm run dev` | `:3000` |
| Socket.IO | `npm run realtime:dev` (`tsx watch realtime/server.ts`) | `:3001` |

- CORS: `REALTIME_CORS_ORIGIN` (default `http://localhost:3000` and `http://localhost:3002`), credentials on.
- Handshake: Auth.js httpOnly cookie decrypted with `AUTH_SECRET`. Identity from JWT `sub` + `username` only (`realtime/auth.ts` — `resolveRealtimeUser`, `createAuthMiddleware`).
- HTTP `POST /signal` (Bearer `AUTH_SECRET`) lets Server Actions ping a user inbox, a squad room, or a **channel feed** without embedding Socket.IO in Next.

**Server files**

| Path | Role |
| ---- | ---- |
| `realtime/server.ts` | Process entry |
| `realtime/app.ts` | `createRealtimeApp` — connection handlers + `/signal` |
| `realtime/authorize-room.ts` | `authorizeRoomJoin` |
| `realtime/authorize-channel.ts` | `authorizeChannelJoin` |
| `realtime/presence.ts` | `PresenceStore` |
| `src/lib/realtime/events.ts` | Shared event/type contracts |
| `src/lib/realtime/signal-user.ts` | `signalUser`, `signalSquadInvalidate`, `signalRoomNewMessage`, `signalFeed` |
| `src/lib/realtime/client.ts` | `connectRealtime`, `FocusRealtimeSocket` |
| `src/lib/realtime/browser-socket.ts` | `acquireRealtimeSocket`, `releaseRealtimeSocket` |
| `src/lib/realtime/session-cookie.ts` | Cookie name helpers |

### Rooms (body doubling)

**Durable (Postgres)**

- `RoomParticipant.userId @unique` → one room per user in the DB.
- `joinRoom` / `upsertRoomParticipant` deletes other memberships then upserts (`src/features/rooms/actions.ts`, `repository.ts`).
- Leave is explicit (`leaveRoom`). Finishing a timer does **not** leave the room.
- Presence UI also uses `User.focusingUntil` (FOCUSING vs IDLE).
- Closed squads are also `Room` rows (`isSquad: true`); they are hidden from the public room list.
- Custom public rooms: Proof of Work **54h** completed FOCUS (`TRUSTED_CREATOR_FOCUS_MINUTES`, `ROOM_PROOF_OF_WORK_ERROR` in `src/features/rooms/trust.ts`).

**Transient (in-memory `PresenceStore`)**

- Join evicts the user from other Socket.IO rooms first.
- Multi-tab: multiple `socketIds` per user; user drops when the last socket leaves.
- Disconnect broadcasts `room:presence` to remaining members.
- Not a source of truth: membership is `RoomParticipant` / `SquadMembership`.

**Client:** `src/lib/realtime/use-room-socket.ts` — `useRoomSocket` → `room:join` / `room:leave`, listen `room:presence`. Squad chat: `use-squad-socket.ts` also listens `room:new_message`.

**Room feature surface**

| Path | Key exports |
| ---- | ----------- |
| `src/features/rooms/actions.ts` | `joinRoom`, `leaveRoom`, `pingRoomPresence`, `getRoomState`, `beginRoomFocusSession`, `createCustomRoom`, `updateRoomSettings`, `deleteRoom` |
| `src/features/rooms/repository.ts` | `findRoomById/Slug`, `listRoomsWithPresence`, `upsertRoomParticipant`, `findDashboardRoomMembership`, `getRoomState`, `createRoom`, `deleteRoomById`, focus-session helpers |
| `src/features/rooms/get-room-page.ts` | `getRoomPage` — `{ kind: "public" \| "squad" }` |
| `src/features/rooms/get-dashboard-room.ts` | `getUserPublicRoom` |
| `src/components/rooms/room-view.tsx` | Public room UI + Deep Space |
| `src/components/rooms/create-room-sheet.tsx` | Create / locked PoW button |
| `src/components/rooms/delete-room-button.tsx`, `room-owner-menu.tsx` | Creator delete |
| `src/components/dashboard/room-portal-card.tsx` | Dashboard portal when in a public room |

### Personal inbox (`user_${userId}`)

On connect, every socket joins `user_${id}` (`socketUserName` in `events.ts`).

| Event | Meaning | Client listener |
| ----- | ------- | --------------- |
| `notification:new` | Unread social / oath notification | `NotificationBell` via `useUserSocket` |
| `friend_request:updated` | Friend request UI | `profile-social-actions`, etc. |
| `report:new` | Pending report for admin shield | `HqShield` |
| `match:success` | Mutual swipe → duo `{ squadId, slug }` | `MatchDeck` |
| `squad:partner_started_focus` | Partner started Deep Space | `PartnerFocusListener` |
| `squad:disbanded` | Partner left; squad destroyed | `PartnerFocusListener` → toast + `/dashboard` |

`USER_SIGNAL_EVENTS` whitelist lives in `src/lib/realtime/events.ts`. Server Actions use `signalUser()` → `/signal`.

**Hooks / listeners**

| Path | Export |
| ---- | ------ |
| `src/lib/realtime/use-user-socket.ts` | `useUserSocket` |
| `src/components/layout/partner-focus-listener.tsx` | `PartnerFocusListener` (mounted in `(app)`, `(focus)`, `(admin)`, `u` layouts) |
| `src/components/layout/notification-bell.tsx` | `NotificationBell` |

### Channel feed rooms (`channel_${channelId}`)

Viewers `channel:join` via `useChannelSocket`. Live mutations are **payloads**:

| Event | Meaning |
| ----- | ------- |
| `feed:new_post` | Full serializable post; clients unshift if id is new |
| `feed:update_metrics` | `{ postId, likesCount?, viewsCount? }` |
| `feed:new_comment` | `{ postId, commentsCount, newComment }` |

`channel:invalidate` / `channel:invalidated` remains as a cache fallback.

| Path | Export |
| ---- | ------ |
| `src/lib/realtime/use-channel-socket.ts` | `useChannelSocket` |
| `src/lib/realtime/use-feed-socket.ts` | `useFeedSocket` |
| `src/components/channels/live-feed.tsx` | `LiveFeed` |

**Not built:** public room chat, typing, reactions, DMs, Redis adapter, managed realtime (Pusher/Ably). Squads have a **private** `RoomMessage` thread (see §3).

### Full Socket.IO event index

**Client → server:** `room:join`, `room:leave`, `channel:join`, `channel:leave`, `channel:invalidate`, `squad:invalidate`, `user:signal`

**Server → client:** `room:joined`, `room:left`, `room:presence`, `room:new_message`, `channel:invalidated`, `squad:invalidated`, `notification:new`, `friend_request:updated`, `report:new`, `match:success`, `squad:partner_started_focus`, `squad:disbanded`, `feed:new_post`, `feed:update_metrics`, `feed:new_comment`

---

## 3. Squads & The Blood Oath (Matchmaking)

Pair accountability is shipped. Public body-doubling rooms still exist; closed squads sit on top of `Room`.

### Unlock

- Matchmaking and squad create/join require a **3-day** completed-FOCUS streak (`SQUAD_MIN_STREAK`, `verifySquadEligibility` in `src/features/squads/eligibility.ts`). Below that, `/match` shows `MatchLocked`.

### Pair matchmaking

- Opt-in card: `MatchProfile` (tags, age, study level, `dailyGoalHours`, bio). Incomplete profiles cannot swipe.
- `Swipe` is unique `(swiperId, targetId)`. A **mutual like** creates a 2-person closed squad (`createMatchedDuo`, default name `Focus Duo` / `MATCHED_SQUAD_NAME`) and signals the partner `match:success`.
- One squad per user (`SquadMembership.userId @unique`). Already-matched users are redirected to their dojo.

**Code map — matchmaking**

| Path | Key exports |
| ---- | ----------- |
| `src/features/matchmaking/actions.ts` | `updateMatchProfile`, `processSwipe` |
| `src/features/matchmaking/repository.ts` | `findSwipe`, `createSwipe`, `upsertMatchProfile`, `listUnswipedProfiles`, … |
| `src/features/matchmaking/get-match.ts` | `getMatchPage` |
| `src/features/matchmaking/schema.ts` | swipe/profile Zod, `MATCH_DECK_SIZE`, … |
| `src/features/matchmaking/tags.ts` | `MATCH_TAGS`, `tagsFromProfile` |
| `src/features/matchmaking/score.ts` | `calculateMatchScore`, `rankMatchCandidates`, `MIN_MATCH_SCORE` |
| `src/features/squads/repository.ts` | **`createMatchedDuo`** (called from `processSwipe`) |
| UI | `src/components/match/match-deck.tsx`, `match-profile-setup.tsx`, `edit-match-profile-dialog.tsx`, `match-locked.tsx` |
| Route | `src/app/(app)/match/page.tsx` |

### Blood Oath (freeze)

- Closed rooms store `squadStatus` (`ACTIVE` \| `FROZEN`), `slackerId`, and `lastGraceDate`.
- Health check (`decideSquadOath` in `src/features/squads/health.ts`): if a member’s civil-day streak is **0** and today is not a grace day, the squad **freezes**. Focus UI for that room is blocked.
- The partner who did not miss is the judge (`SquadJudgment`):
  - **Forgive** → `forgivePartner` → `forgiveSquadRoom` + same-day `lastGraceDate`.
  - **Break Contract** → `dissolveSquad` → `dissolveSquadRoom`. Room + memberships deleted.
- Oath notices: `SQUAD_FROZEN_SLACKER`, `SQUAD_FROZEN_JUDGE`, `SQUAD_FORGIVEN`, `SQUAD_DISSOLVED`. Realtime: `squad:invalidate` → `squad:invalidated`.

### Leave = full disband

- `leaveSquad` → `leaveSquadMembership` **deletes the entire Room** (cascade memberships/messages/participants).
- Partners get `SQUAD_DISBANDED` notification + `squad:disbanded` socket → toast + redirect `/dashboard`.
- Leaver redirects to `/match`.

### Weekly global rankings

- Route `/leaderboard` (`src/app/(app)/leaderboard/page.tsx`).
- Tabs: **Top Squads** | **Top Rooms** | **Lone Wolves** (solo users with no squad membership and no `RoomParticipant`).
- Weekly window: completed FOCUS since **UTC Monday**.

**Code map — squads**

| Path | Key exports |
| ---- | ----------- |
| `src/features/squads/actions.ts` | `createSquad`, `joinSquad`, `leaveSquad`, `sendSquadMessage`, `getSquadChatMessages`, `evaluateSquadHealth`, `forgivePartner`, `dissolveSquad` |
| `src/features/squads/repository.ts` | `createSquadWithOwner`, `createMatchedDuo`, `joinSquadIfOpen`, `leaveSquadMembership`, `freezeSquadRoom`, `forgiveSquadRoom`, `dissolveSquadRoom`, `findDashboardSquadMembership`, chat helpers, … |
| `src/features/squads/health.ts` | `decideSquadOath` |
| `src/features/squads/eligibility.ts` | `verifySquadEligibility` |
| `src/features/squads/get-dojo.ts` | `getUserSquadRoom`, `getSquadDojo`, `toSquadMessageView`, … |
| `src/features/squads/notify-partner-focus.ts` | `notifySquadPartnersStartedFocus` |
| `src/features/squads/schema.ts` | capacity/status/eligibility constants + Zod |
| UI | `squad-room-view.tsx`, `squad-chat.tsx`, `squad-accountability-board.tsx`, `squad-judgment.tsx`, `leave-squad-button.tsx`, `squad-gateway.tsx` |
| Dashboard | `squad-portal-card.tsx` via `getUserSquadRoom` on `dashboard/page.tsx` |

**Code map — leaderboard**

| Path | Exports |
| ---- | ------- |
| `src/features/leaderboard/actions.ts` | `getWeeklySquadLeaderboard`, `getTopRooms`, `getTopSoloUsers` |
| `src/features/leaderboard/get-leaderboard.ts` | `getWeeklySquadLeaderboard`, `getWeeklyRoomLeaderboard`, `getTopSoloUsers`, `squadDisplayName` |
| `src/features/leaderboard/repository.ts` | `listActiveSquads`, `listPublicRooms`, `listSoloUsers`, `sumCompletedFocusSince` |
| `src/features/leaderboard/schema.ts` | `LEADERBOARD_SIZE` (= 50) |
| UI | `squad-leaderboard.tsx`, `room-leaderboard.tsx`, `solo-leaderboard.tsx` |

---

## 4. Social & Community

### Channels / live feed

- One channel per trusted creator (**48h** completed FOCUS — `CHANNEL_CREATOR_FOCUS_MINUTES`). Public rooms unlock at **54h** PoW.
- Handle/username share a namespace: `createChannel` checks `isUsernameTaken`; `signUpAction` checks `isChannelHandleTaken`.
- `Article` is the post model (`title` optional). Owner-only `createPost`. Tags optional (`POST_CATEGORIES` in `src/config/categories.ts`: Admissions, Study, Exams, Career, Languages, STEM, Medicine, Humanities, Arts — max 3).
- Optional image: `compressImageToFeedDataUrl` (max width **800px**, JPEG **0.7**).
- Hidden rows (`isHidden`) excluded from feed and comment counts.
- Tabs: **Feed** vs **Feynman Notes**; owner checkbox “Post as Feynman Explanation”.
- **Live Feed:** `LiveFeed` + `useFeedSocket`. Actions broadcast after Postgres writes.

**Code map — channels**

| Path | Key exports |
| ---- | ----------- |
| `src/features/channels/actions.ts` | `createChannel`, `deleteChannel`, `createPost`, `toggleChannelSubscription`, `getPostComments`, `postComment`, `replyToComment`, `voteComment`, `moderateContent`, `recordPostView`, `togglePostLike`, `getUserChannels`, `getDiscoverChannels` |
| `src/features/channels/repository.ts` | channel/post/comment/like/view queries, `findChannelByCreatorId`, `deleteChannelById`, … |
| `src/features/channels/schema.ts` | Zod + `channelHref`, limits |
| `src/features/channels/get-channels.ts` | page loaders |
| UI | `channel-feed.tsx`, `live-feed.tsx`, `feed-post.tsx`, `post-composer.tsx`, `comment-thread.tsx`, `like-button.tsx`, `subscribe-button.tsx`, `create-channel-sheet.tsx`, `delete-channel-button.tsx`, `post-category-chips.tsx`, `report-menu.tsx`, `channels-list.tsx` |
| Routes | `/channels`, `/c/[handle]` (`src/app/(app)/c/[handle]/page.tsx`). **No** `/channels/[slug]/[articleId]` route. |

### Likes / views / comments

- `PostLike` / `PostView` unique per user per article.
- Comments: roots by `upvoteCount`; replies flattened to root in actions; `CommentVote` toggles.

### Social graph

- Follow, friendship (PENDING/ACCEPTED), username search.
- Notifications: `FRIEND_REQUEST`, `FRIEND_ACCEPTED`, `NEW_FOLLOWER` (followers do not count toward unread badge), plus squad oath / disband types.
- Unique `(recipientId, actorId, type)`.

**Code map**

| Path | Key exports |
| ---- | ----------- |
| `src/features/social/actions.ts` | `followUserAction`, `unfollowUserAction`, `sendFriendRequestAction`, `acceptFriendRequestAction`, `rejectFriendRequestAction` |
| `src/features/social/repository.ts` | follow/friendship CRUD + list helpers |
| `src/features/social/relation.ts` | `getSocialCounts`, `getViewerSocialRelation` |
| `src/features/search/actions.ts` + `repository.ts` | global search |
| `src/components/search/global-search.tsx` | Search UI |
| Notifications | `src/features/notifications/{actions,repository,load}.ts`, `notifications-list.tsx`, `mark-all-read-button.tsx` |

### Profiles

- `/u/[username]`: pet, stats, activity grid, social counts, avatar, **Visit Channel** / “No channel yet” (`findChannelByCreatorId`).
- Owner-only Profile / Diary tabs; header stays mounted.

**Code map:** `src/features/profile/{actions,repository,get-profile,customization,schema}.ts`; UI under `src/components/profile/`.

### Dashboard portals

Priority in `TodayFocus`: Squad (`SquadPortalCard`) → public Room (`RoomPortalCard`) → `StartFocusButton`.

---

## 5. Moderation & Safety

### Reports

- `Report`: `reporterId`, `reportedUserId`, optional `articleId` / `commentId`, `reason`, `status` string PENDING/RESOLVED/REJECTED.
- `createReport` never trusts client `reportedUserId`; loads author from visible content. Cannot report self. Duplicate PENDING rejected.
- UI: `ReportMenu` on others’ posts/comments/channels/users.

### `/hq-panel`

- Route group `(admin)`. Layout: `auth()` + `isAdminEmail` (`ADMIN_EMAIL`). Else **`notFound()`**.
- Actions: Hide (`isHidden`), Warn (`warnings + 1`), Resolve, Reject (`src/features/reports/actions.ts`).
- Header **HqShield** + `report:new` socket.

### Permanent account deletion

- `deleteAccount` (`src/features/account/actions.ts`): if in a squad → partners `SQUAD_PARTNER_DELETED`, `dissolveSquadRoom`, then `deleteUserById` + `signOut`.

---

## 6. Retention & Gamification

### Elite Focus Diary

- Model `DailyReflection`: `@@unique([userId, localDate])` in `focus-tz`.
- Unlock: **7200s** (`DIARY_UNLOCK_SEC`) completed FOCUS today in local zone.
- Dashboard: `FocusDiaryCard` / `FocusDiaryForm`. Archive: `/u/[username]/diary` (owner only).

**Code map:** `src/features/diary/{actions,repository,get-diary,schema}.ts`.

### XP / streak / pet

- XP: completed FOCUS minutes, capped 12h/UTC day, idempotent `clientId`.
- Streak: consecutive civil days in `focus-tz` (`src/features/focus/streak.ts`). Missing **today** does not break; missed **yesterday** freezes oath.
- Pet: onboarding species; XP → level; shown across UI.

---

## 7. Database map (Prisma)

Source: `prisma/schema.prisma`.

### Enums

`FocusMode`, `PetSpecies`, `FocusGoal`, `FocusStatus`, `InterestBadge`, `FriendshipStatus`,  
`NotificationType`: `FRIEND_REQUEST`, `FRIEND_ACCEPTED`, `NEW_FOLLOWER`, `SQUAD_FROZEN_SLACKER`, `SQUAD_FROZEN_JUDGE`, `SQUAD_FORGIVEN`, `SQUAD_DISSOLVED`, `SQUAD_PARTNER_DELETED`, `SQUAD_DISBANDED`.

### Models & critical constraints

| Model | Role / constraints |
| ----- | ------------------ |
| User | Identity, `isOnboarded`, `avatarUrl`, `focusingUntil`, `warnings`; email/username unique |
| FocusSession | Timer truth; `clientId` unique; `user` Cascade; `room` SetNull |
| DailyReflection | `@@unique([userId, localDate])` |
| Room | `slug` unique; squad fields; `createdBy` SetNull |
| RoomParticipant | `@@id([roomId,userId])`; **`userId @unique`** → one room at a time; Cascade |
| SquadMembership | `@@unique([userId,roomId])`; **`@@unique([userId])`** → one squad; Cascade |
| RoomMessage | Private squad chat; Cascade; reply SetNull |
| MatchProfile | `userId` @id |
| Swipe | `@@unique([swiperId,targetId])` |
| Channel | `slug` + `handle` unique; creator Cascade |
| ChannelSubscription | `@@unique([userId,channelId])` |
| Article | Posts; `isHidden`, `isFeynman`, `tags[]`, optional `imageUrl` |
| PostLike / PostView | Unique per (post,user) |
| Comment / CommentVote | Soft-hide; votes unique |
| Report | Soft-mod queue; article/comment SetNull |
| Pet | `userId` unique |
| Follow | Composite id |
| Friendship | `@@unique([user1Id,user2Id])` |
| Notification | `@@unique([recipientId,actorId,type])` |
| PasswordResetToken | token unique |

---

## 8. App routes inventory

| Route | File |
| ----- | ---- |
| `/` | `src/app/page.tsx` |
| `/onboarding` | `src/app/onboarding/page.tsx` |
| `/dashboard` | `src/app/(app)/dashboard/page.tsx` |
| `/analytics` | `src/app/(app)/analytics/page.tsx` |
| `/rooms`, `/rooms/[slug]` | `src/app/(app)/rooms/...` |
| `/channels`, `/channels/[slug]` | `src/app/(app)/channels/...` |
| `/c/[handle]` | `src/app/(app)/c/[handle]/page.tsx` |
| `/search` | `src/app/(app)/search/page.tsx` |
| `/notifications` | `src/app/(app)/notifications/page.tsx` |
| `/match` | `src/app/(app)/match/page.tsx` |
| `/leaderboard` | `src/app/(app)/leaderboard/page.tsx` |
| `/hq-panel` | `src/app/(admin)/hq-panel/page.tsx` |
| `/focus`, `/focus/session`, `/focus/summary` | `src/app/(focus)/focus/...` |
| `/u/[username]`, `/diary`, `/[list]` | `src/app/u/...` |
| Auth pages | `src/app/(auth)/sign-in|sign-up|forgot-password|new-password` |
| API | `src/app/api/auth/[...nextauth]`, `src/app/api/focus/clear-presence` |

Bottom nav (`src/components/layout/bottom-nav.tsx`): Home · Rooms · Channels · Profile.

---

## 9. Missing / tech debt

### README / realtime README are stale

- README still understates V2 (match, squads/chat, diary, leaderboard, HQ, password reset, `/c/[handle]`, subscriptions, likes/views, reports).
- README route table may list `/channels/.../[articleId]` — **route absent**.
- README / `realtime/README.md` historically claimed WS notifications out of scope — inbox + live feed events exist.
- Domains table in README omits `diary`, `reports`, `account`, `squads`, `matchmaking`, `leaderboard`.

### PWA

- **Present:** `src/app/manifest.ts`, `public/sw.js`, `PwaProvider` (prod-only register), `appleWebApp` metadata.
- **Gap:** `public/` currently lists `sw.js` only. Manifest / SW reference `/icons/icon-192.png`, `/icons/icon-512.png`, `/icons/apple-touch-icon.png`. **`public/icons/` missing** → install icons 404.

### Framer Motion desks

- **Done.** `room-desk-grid.tsx` + onboarding `AnimatePresence`; respects `prefers-reduced-motion`.

### Seed rooms (academic)

- **Done** in `prisma/seed.ts` (system rooms, `createdById` null): ЕГЭ Проф. Математика, IELTS / TOEFL Prep, Защита диплома, IT & Алгоритмы.
- Old slugs `night-coding`, `deep-study`, `quiet-library` deleted on seed when system rooms.
- Dev user seed focus grant should match current trust gates (rooms **54h**).

### Other debt

| Item | Note |
| ----- | ---- |
| HQ not in middleware | Intentional (404 vs leak). |
| Dual user sockets | Admin header: bell + shield each call `useUserSocket` → two connections. |
| `user:signal` from clients | Whitelisted ping without payload; could be server-only. |
| Prisma singleton in Next | Dev `globalThis.prisma` can stale after `prisma generate` until restart. |
| Comment tree vs UI | Flattened in action; schema still nested-capable. |
| No OAuth | Credentials only. |
| No Redis | Presence dies if realtime restarts; membership in Postgres survives. |
| Report `status` is String | App Zod constrains PENDING/RESOLVED/REJECTED. |
| `proxy.ts` vs `/u` | Profile/diary not middleware-gated; diary 404s non-owners in page. |
| No `src/features/pet/actions.ts` | XP via focus/onboarding + pet repository only. |
| `AGENTS.md` | Next.js agent rules pointer only — not a product map. |

### Explicitly out of scope (still true)

Public room chat, typing, reactions, DMs, reposts, renaming `Article` → Post, managed realtime vendors.

### Cleaned up

**Focus Paths** (guided curricula) fully removed. **Nemesis / Rivalry** feature fully removed (model + UI + actions). Do not reintroduce without an explicit task.

---

## 10. Exhaustive technical index

### 10.1 All Server Actions (`src/features/*/actions.ts`)

| Domain | File | Actions |
| ------ | ---- | ------- |
| Focus | `src/features/focus/actions.ts` | `saveFocusSessionAction`, `announceFocusing`, `clearFocusingPresence`, `getUserFocusingStatus` |
| Rooms | `src/features/rooms/actions.ts` | `joinRoom`, `leaveRoom`, `pingRoomPresence`, `getRoomState`, `beginRoomFocusSession`, `createCustomRoom`, `updateRoomSettings`, `deleteRoom` |
| Squads | `src/features/squads/actions.ts` | `createSquad`, `joinSquad`, `leaveSquad`, `sendSquadMessage`, `getSquadChatMessages`, `evaluateSquadHealth`, `forgivePartner`, `dissolveSquad` |
| Matchmaking | `src/features/matchmaking/actions.ts` | `updateMatchProfile`, `processSwipe` |
| Leaderboard | `src/features/leaderboard/actions.ts` | `getWeeklySquadLeaderboard`, `getTopRooms`, `getTopSoloUsers` |
| Channels | `src/features/channels/actions.ts` | `createChannel`, `deleteChannel`, `getUserChannels`, `getDiscoverChannels`, `toggleChannelSubscription`, `createPost`, `getPostComments`, `postComment`, `replyToComment`, `voteComment`, `moderateContent`, `recordPostView`, `togglePostLike` |
| Social | `src/features/social/actions.ts` | `followUserAction`, `unfollowUserAction`, `sendFriendRequestAction`, `acceptFriendRequestAction`, `rejectFriendRequestAction` |
| Notifications | `src/features/notifications/actions.ts` | `markNotificationReadAction`, `markAllNotificationsReadAction` |
| Reports | `src/features/reports/actions.ts` | `createReport`, `hideReportedContent`, `warnReportedUser`, `closeReport` |
| Diary | `src/features/diary/actions.ts` | `createDailyReflection` |
| Profile | `src/features/profile/actions.ts` | `updateProfileCustomization`, `updateAvatar` |
| Account | `src/features/account/actions.ts` | `deleteAccount` |
| Auth | `src/features/auth/actions.ts` | `signInAction`, `signUpAction`, `signOutAction`, `requestPasswordResetAction`, `resetPasswordAction` |
| Onboarding | `src/features/onboarding/actions.ts` | `completeOnboarding` |
| Search | `src/features/search/actions.ts` | `searchUsersAction`, `searchPostsByTag` |

### 10.2 Repository / query modules (full export lists)

| File | Functions |
| ---- | --------- |
| `src/features/focus/repository.ts` | `createFocusSession`, `recordFocusSessionWithXp`, `findFocusSessionByClientId`, `getLatestCompletedFocusSession`, `listFocusSessions`, `listCompletedFocusStartTimes`, `listFocusStartTimes`, `getFocusStats`, `sumCompletedFocusSecSince`, `listCompletedFocusAnalyticsSessions`, `setUserFocusingUntil`, `clearUserFocusing`, `reconcileFocusingPresence`, `isUserFocusingNow`, `focusingUserIdsAmong` |
| `src/features/rooms/repository.ts` | `findRoomBySlug`, `findRoomById`, `listRoomsWithPresence`, `upsertRoomParticipant`, `removeRoomParticipant`, `findDashboardRoomMembership`, `getRoomState`, `createIncompleteRoomFocusSession`, `closeOpenRoomFocusSessions`, `findOpenRoomFocusSession`, `completeFocusSessionById`, `createRoom`, `isRoomSlugTaken`, `updateRoomSettings`, `deleteRoomById` |
| `src/features/squads/repository.ts` | `findSquadRoom`, `findMembership`, `findMembershipForUser`, `findDashboardSquadMembership`, `removeMembershipForUserInRoom`, `listSquadPartnerUserIds`, `isRoomSlugTaken`, `allocateSquadSlug`, `createSquadWithOwner`, `createMatchedDuo`, `joinSquadIfOpen`, `leaveSquadMembership`, `findSquadMessageInRoom`, `createSquadMessage`, `findSquadRoomById`, `listSquadMemberships`, `listSquadMessages`, `findSquadOathSnapshot`, `freezeSquadRoom`, `forgiveSquadRoom`, `dissolveSquadRoom`, `findSquadDeparture` |
| `src/features/matchmaking/repository.ts` | `findSwipe`, `createSwipe`, `findMatchProfile`, `findUserTagSources`, `upsertMatchProfile`, `listUnswipedProfiles`, `userExists` |
| `src/features/leaderboard/repository.ts` | `listActiveSquads`, `listPublicRooms`, `listSoloUsers`, `sumCompletedFocusSince` |
| `src/features/channels/repository.ts` | `listFollowedChannels`, `listDiscoverChannels`, `findChannelByHandle`, `findChannelBySlug`, `findChannelById`, `countChannelsByCreator`, `isChannelHandleTaken`, `isChannelSlugTaken`, `createChannel`, `findChannelByCreatorId`, `findChannelSubscription`, `toggleChannelSubscriptionRecord`, `listChannelPosts`, `listFeedPostsByTag`, `listFeedPostsByText`, `findFeedPostById`, `countArticleEngagement`, `findArticleById`, `createArticle`, `findCommentById`, `listArticleCommentsPage`, `createComment`, `toggleCommentVote`, `hideArticle`, `hideComment`, `createPostView`, `togglePostLike`, `deleteChannelById` |
| `src/features/social/repository.ts` | `countFollowers`, `countFollowing`, `countFriends`, `isFollowing`, `findFriendshipBetween`, `createFollow`, `deleteFollow`, `createFriendshipRequest`, `acceptFriendship`, `rejectFriendship`, `listFollowers`, `listFollowing`, `listFriends` |
| `src/features/notifications/repository.ts` | `createNotification`, `deleteNotifications`, `countUnreadNotifications`, `listNotificationsForUser`, `markNotificationRead`, `markNotificationReadByActor`, `markAllNotificationsRead`, `upsertOathNotification` |
| `src/features/reports/repository.ts` | `createReport`, `findVisibleArticleAuthor`, `findVisibleCommentAuthor`, `findReportableUserByUsername`, `findVisibleChannelCreator`, `hasPendingReport`, `listPendingReports`, `findReportById`, `setReportStatus`, `incrementUserWarnings`, `countPendingReports`, `findAdminUserId` |
| `src/features/diary/repository.ts` | `sumCompletedFocusSecInRange`, `findReflectionForLocalDate`, `createDailyReflection`, `listReflectionsForUser` |
| `src/features/pet/repository.ts` | `getPet`, `addPetExperience`, `subtractPetExperience` |
| `src/features/profile/repository.ts` | `findPublicUserByUsername`, `updateUserCustomization`, `updateUserAvatar` |
| `src/features/account/repository.ts` | `deleteUserById` |
| `src/features/auth/repository.ts` | `findCredentialsByEmail`, `isEmailTaken`, `isUsernameTaken`, `createUser`, `replacePasswordResetToken`, `findPasswordResetToken`, `deletePasswordResetToken`, `consumePasswordResetToken` |
| `src/features/onboarding/repository.ts` | `getOnboardingState`, `isOnboardingComplete`, `completeOnboardingRecord` |
| `src/features/search/repository.ts` | `searchUsersByUsername` |

### 10.3 Domain helpers (non-action)

| File | Notable exports |
| ---- | --------------- |
| `src/features/squads/health.ts` | `decideSquadOath` |
| `src/features/squads/eligibility.ts` | `verifySquadEligibility` |
| `src/features/squads/get-dojo.ts` | `getUserSquadRoom`, `getSquadDojo` |
| `src/features/rooms/trust.ts` | `canCreateRoom`, `canCreateChannel`, PoW constants (rooms **54h**, channels **48h**) |
| `src/features/focus/session-rules.ts` | `evaluateSessionTiming` |
| `src/features/focus/streak.ts` | `computeStreak` |
| `src/features/matchmaking/score.ts` | `calculateMatchScore` |
| `src/config/categories.ts` | `POST_CATEGORIES`, `resolvePostCategory` |
| `src/lib/db/safe-user.ts` | `safeUserSelect`, `safeUserWithPetSelect` |

### 10.4 Major client components (by area)

- **Focus:** `src/components/focus/*` (timer, setup, summary, deep space, sync, timezone)
- **Dashboard:** `src/components/dashboard/*` (today-focus, portals, diary, start-focus)
- **Rooms:** `src/components/rooms/*`
- **Squads:** `src/components/squads/*`
- **Match:** `src/components/match/*`
- **Channels:** `src/components/channels/*`
- **Leaderboard:** `src/components/leaderboard/*`
- **Profile:** `src/components/profile/*`
- **Notifications / layout:** `notification-bell`, `partner-focus-listener`, `hq-shield`, `bottom-nav`, `page-header`
- **Admin:** `src/components/admin/hq-reports.tsx`
- **UI primitives:** `src/components/ui/*` (button, alert-dialog, tabs, inset-group, focus-avatar, …)

### 10.5 Realtime client hooks

| Hook | File |
| ---- | ---- |
| `useRoomSocket` | `src/lib/realtime/use-room-socket.ts` |
| `useSquadSocket` | `src/lib/realtime/use-squad-socket.ts` |
| `useUserSocket` | `src/lib/realtime/use-user-socket.ts` |
| `useChannelSocket` | `src/lib/realtime/use-channel-socket.ts` |
| `useFeedSocket` | `src/lib/realtime/use-feed-socket.ts` |
| `useFocusSync` | `src/components/focus/use-focus-sync.ts` |

### 10.6 npm scripts (`package.json`)

`dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:realtime`, `realtime:dev`, `realtime:start`, `postinstall`, `db:migrate`, `db:deploy`, `db:seed`, `db:reset`, `db:studio`.

---

*This document supersedes the 17 August 2026 Project State Report while preserving its architectural narratives and expanding them with exhaustive file/function proof from `src/`, `prisma/`, and `realtime/`.*
