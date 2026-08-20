import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { PresenceStore } from "./presence";

describe("PresenceStore (transient)", () => {
  it("joins and lists members", () => {
    const store = new PresenceStore();
    const members = store.join("room-1", "s1", {
      id: "u1",
      username: "alice",
    });

    assert.deepEqual(members, [
      { userId: "u1", username: "alice", status: "IDLE" },
    ]);
  });

  it("keeps one member across two sockets until both leave", () => {
    const store = new PresenceStore();
    store.join("room-1", "s1", { id: "u1", username: "alice" });
    store.join("room-1", "s2", { id: "u1", username: "alice" });

    assert.equal(store.list("room-1").length, 1);

    store.leave("room-1", "s1", "u1");
    assert.equal(store.list("room-1").length, 1);

    store.leave("room-1", "s2", "u1");
    assert.equal(store.list("room-1").length, 0);
  });

  it("enforces one user in one room", () => {
    const store = new PresenceStore();
    store.join("a", "s1", { id: "u1", username: "alice" });
    store.join("b", "s1", { id: "u1", username: "alice" });

    assert.equal(store.list("a").length, 0);
    assert.equal(store.list("b").length, 1);
  });

  it("disconnect removes transient presence from the current room", () => {
    const store = new PresenceStore();
    store.join("a", "s1", { id: "u1", username: "alice" });

    const touched = store.disconnect("s1", "u1");

    assert.deepEqual(touched, ["a"]);
    assert.equal(store.list("a").length, 0);
  });
});
