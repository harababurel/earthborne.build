import { beforeAll, describe, expect, it } from "vitest";
import type { StoreApi } from "zustand";
import { getMockStore } from "@/test/get-mock-store";
import { VERSION } from "../persist/storage";
import type { StoreState } from "../slices";
import { prepareBackup, restoreBackup } from "./backup";
import { reconcileItems } from "./sync-reconciliation";

describe("prepareBackup()", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  it("creates a backup file", () => {
    const backup = prepareBackup(store.getState());
    const parsed = JSON.parse(backup);
    expect(parsed.version).toEqual(VERSION);
    expect(parsed.data.data).toBeDefined();
    expect(parsed.data.metadata).not.toBeDefined();
  });
});

describe("restoreBackup", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  it("restores a backup file", async () => {
    const state = store.getState();
    state.app.clientId = "Test";

    const backup = prepareBackup(store.getState());

    const next = await restoreBackup(
      store.getState(),
      new File([backup], "backup.json"),
    );

    expect(next.app.clientId).toEqual(state.app.clientId);
  });

  it("ignores non-portable metadata and auth slices in backup files", async () => {
    const state = store.getState();
    const backup = JSON.parse(prepareBackup(state));
    expect(backup.data.auth).not.toBeDefined();
    expect(backup.data.sync).not.toBeDefined();

    backup.data.metadata = {
      cards: { injected: { name: "<script>x</script>" } },
    };
    backup.data.auth = { session: { id: "forged" } };

    const next = await restoreBackup(
      state,
      new File([JSON.stringify(backup)], "backup.json"),
    );

    expect(next.metadata).toEqual(state.metadata);
    expect(next.auth).toEqual(state.auth);
  });

  it("resets sync state on restore so missing server items are not deleted on next sync", async () => {
    const state = store.getState();
    const backup = prepareBackup(state);

    const syncedState: StoreState = {
      ...state,
      sync: {
        ...state.sync,
        decks: {
          ...state.sync.decks,
          manifestVersion: "v1",
          items: {
            "server-only-deck": {
              version: "rev-1",
              status: "idle",
              lastSyncedAt: Date.now(),
              error: null,
              conflict: null,
            },
          },
        },
      },
    };

    const next = await restoreBackup(
      syncedState,
      new File([backup], "backup.json"),
    );

    expect(next.sync.decks.items).toEqual({});
    expect(next.sync.decks.manifestVersion).toBeNull();

    const plan = reconcileItems(next.data.decks, next.sync.decks.items, [
      { id: "server-only-deck", revision: "rev-1" },
    ]);
    expect(plan.remoteDeletions).toEqual([]);
    expect(plan.downloads).toContain("server-only-deck");
  });
});
