import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  canCreateChannel,
  canCreateRoom,
  CHANNEL_CREATOR_FOCUS_MINUTES,
  MAX_CHANNELS_PER_USER,
  TRUSTED_CREATOR_FOCUS_MINUTES,
} from "./trust";

const HOUR = 60 * 60;

describe("Trust System — rooms (54h completed FOCUS)", () => {
  it("new user at 0h cannot create a room", () => {
    assert.equal(canCreateRoom(0), false);
  });

  it("53h 59m cannot create a room", () => {
    const justUnder =
      (TRUSTED_CREATOR_FOCUS_MINUTES - 1) * 60; /* 53h 59m in seconds */
    assert.equal(justUnder, 53 * HOUR + 59 * 60);
    assert.equal(canCreateRoom(justUnder), false);
  });

  it("exactly 54h can create a room", () => {
    const exactly = TRUSTED_CREATOR_FOCUS_MINUTES * 60;
    assert.equal(exactly, 54 * HOUR);
    assert.equal(canCreateRoom(exactly), true);
  });

  it("more than 54h can still create a room", () => {
    assert.equal(canCreateRoom(54 * HOUR + 1), true);
  });
});

describe("Trust System — channels (48h completed FOCUS)", () => {
  it("48h unlocks channels but not rooms", () => {
    assert.equal(canCreateChannel(48 * HOUR, 0), true);
    assert.equal(canCreateRoom(48 * HOUR), false);
  });

  it("47h 59m cannot create a channel", () => {
    const justUnder = (CHANNEL_CREATOR_FOCUS_MINUTES - 1) * 60;
    assert.equal(justUnder, 47 * HOUR + 59 * 60);
    assert.equal(canCreateChannel(justUnder, 0), false);
  });

  it("exactly 48h can create a channel when ownedCount is 0", () => {
    const exactly = CHANNEL_CREATOR_FOCUS_MINUTES * 60;
    assert.equal(exactly, 48 * HOUR);
    assert.equal(canCreateChannel(exactly, 0), true);
  });

  it("user who already has a channel cannot create a second", () => {
    assert.equal(MAX_CHANNELS_PER_USER, 1);
    assert.equal(canCreateChannel(48 * HOUR, 1), false);
    assert.equal(canCreateChannel(100 * HOUR, 1), false);
  });

  it("ownedCount above the cap still blocks", () => {
    assert.equal(canCreateChannel(48 * HOUR, 2), false);
  });
});
