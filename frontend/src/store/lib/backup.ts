import { assert } from "@/utils/assert";
import { appStorage } from "../persist";
import { migrate } from "../persist/migrate";
import { VERSION } from "../persist/storage";
import type { StoreState } from "../slices";
import { getInitialSyncState } from "../slices/sync";

type Backup = { data: Record<string, unknown>; version: number };

const RESTORABLE_SLICES = [
  "achievements",
  "app",
  "data",
  "settings",
  "sharing",
] as const;

export function prepareBackup(state: StoreState) {
  const partialized = appStorage.partialize(state);
  const data = pickRestorableSlices(partialized);

  const backup = JSON.stringify({
    version: VERSION,
    data,
  });

  return backup;
}

export async function restoreBackup(
  state: StoreState,
  buffer: File,
): Promise<StoreState> {
  const file = JSON.parse(await buffer.text());
  assert(validateBackup(file), "Invalid backup file.");
  const migrated = migrate(file.data as Partial<StoreState>, file.version);
  return {
    ...state,
    ...getInitialSyncState(),
    achievements: { completed: {} },
    ...pickRestorableSlices(migrated),
  };
}

function pickRestorableSlices(
  source: Partial<StoreState>,
): Partial<StoreState> {
  const picked: Partial<StoreState> = {};

  for (const key of RESTORABLE_SLICES) {
    if (Object.hasOwn(source, key) && source[key] !== undefined) {
      Object.assign(picked, { [key]: source[key] });
    }
  }

  return picked;
}

function validateBackup(x: unknown): x is Backup {
  return (
    typeof x === "object" &&
    x != null &&
    "version" in x &&
    "data" in x &&
    typeof x.version === "number" &&
    typeof x.data === "object" &&
    x.data != null &&
    "app" in x.data &&
    "data" in x.data &&
    "settings" in x.data
  );
}
