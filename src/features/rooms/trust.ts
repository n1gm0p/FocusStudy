/**
 * Trust gates for community creation — completed FOCUS time only.
 * Rooms unlock at 54h (Proof of Work); channels at 48h and max one per user.
 */

/** Minutes of completed FOCUS time required to create public rooms. */
export const TRUSTED_CREATOR_FOCUS_MINUTES = 54 * 60;

/** Minutes of completed FOCUS time required to create one channel. */
export const CHANNEL_CREATOR_FOCUS_MINUTES = 48 * 60;

/** Max channels a single user may own (P0). */
export const MAX_CHANNELS_PER_USER = 1;

export const ROOM_PROOF_OF_WORK_ERROR =
  "Proof of Work required. You need at least 54 hours of deep work to create a public room.";

export const CHANNEL_PROOF_OF_WORK_ERROR =
  "Proof of Work required. You need at least 48 hours of deep work to create a channel.";

export const SECURITY_VIOLATION_POW =
  "SECURITY_VIOLATION: Insufficient Proof of Work. Action blocked.";

/** Epoch used when summing all-time completed FOCUS for PoW gates. */
export const FOCUS_POW_SINCE = new Date(0);

export function focusMinutesFromSec(totalFocusSec: number): number {
  return Math.floor(Math.max(0, totalFocusSec) / 60);
}

export function isTrustedRoomCreator(totalFocusSec: number): boolean {
  return focusMinutesFromSec(totalFocusSec) >= TRUSTED_CREATOR_FOCUS_MINUTES;
}

export function isTrustedChannelCreator(totalFocusSec: number): boolean {
  return focusMinutesFromSec(totalFocusSec) >= CHANNEL_CREATOR_FOCUS_MINUTES;
}

/** Product gate used by createCustomRoom — pure, unit-testable. */
export function canCreateRoom(totalFocusSec: number): boolean {
  return isTrustedRoomCreator(totalFocusSec);
}

/**
 * Product gate used by createChannel — needs 48h completed FOCUS and
 * fewer than MAX_CHANNELS_PER_USER owned channels.
 */
export function canCreateChannel(
  totalFocusSec: number,
  ownedChannelCount: number,
): boolean {
  return (
    isTrustedChannelCreator(totalFocusSec) &&
    ownedChannelCount < MAX_CHANNELS_PER_USER
  );
}

/** "My Study" → "my-study"; empty names fall back to "room". */
export function slugifyRoomName(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  return base.length > 0 ? base : "room";
}

export function slugifyChannelName(name: string): string {
  return slugifyRoomName(name);
}
