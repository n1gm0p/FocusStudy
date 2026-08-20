import Dexie, { type EntityTable } from "dexie";

import type { FocusMode } from "@/generated/prisma/enums";

/** Focus session captured in the browser, kept until the server confirms it. */
export type LocalFocusSession = {
  id: string;
  mode: FocusMode;
  plannedSec: number;
  elapsedSec: number;
  startedAt: number;
  /** Optional label from setup; absent on older offline rows. */
  taskName: string | null;
  /** Optional Focus Room id for body doubling. */
  roomId: string | null;
  /** Epoch ms of the successful sync, `0` while pending (null is not indexable). */
  syncedAt: number;
};

const localDb = new Dexie("focus-space") as Dexie & {
  focusSessions: EntityTable<LocalFocusSession, "id">;
};

localDb.version(1).stores({
  focusSessions: "id, startedAt, syncedAt",
});

localDb
  .version(2)
  .stores({
    focusSessions: "id, startedAt, syncedAt",
  })
  .upgrade((tx) =>
    tx
      .table("focusSessions")
      .toCollection()
      .modify((row: LocalFocusSession) => {
        if (row.roomId === undefined) {
          row.roomId = null;
        }
      }),
  );

localDb
  .version(3)
  .stores({
    focusSessions: "id, startedAt, syncedAt",
  })
  .upgrade((tx) =>
    tx
      .table("focusSessions")
      .toCollection()
      .modify((row: { pathStepId?: string | null }) => {
        if (row.pathStepId === undefined) {
          row.pathStepId = null;
        }
      }),
  );

export { localDb };
