import type { ShelfDb } from '@/db/types';
import type { KeyValueStore } from '@/settings/kvStore';

import { listImageRefs } from './imageRefs';
import { buildStorageReport, type DiskFile } from './storageReport';

/** Automatyczne sprzątanie nie częściej niż raz na tyle. */
export const ORPHAN_CLEANUP_INTERVAL_MS = 24 * 60 * 60_000;

const LAST_RUN_KEY = 'shelfi.orphanCleanupAt';

export interface OrphanCleanupDeps {
  db: ShelfDb;
  store: KeyValueStore;
  listImageFiles: () => DiskFile[];
  deleteFiles: (uris: string[]) => void;
  now?: number;
}

function lastRun(store: KeyValueStore): number | null {
  try {
    const value = Number(store.getItemSync(LAST_RUN_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/**
 * Usuwa nieużywane obrazy (bez odwołania w bazie, starsze niż 24 h) – te same zasady co przycisk w Pamięci.
 * Takie pliki zostają głównie po przerwaniu aplikacji w trakcie pobierania. Zwraca `null`, gdy od
 * ostatniego sprzątania nie minęła doba.
 */
export function runOrphanCleanup(deps: OrphanCleanupDeps): { count: number; bytes: number } | null {
  const now = deps.now ?? Date.now();
  const last = lastRun(deps.store);
  if (last !== null && now - last < ORPHAN_CLEANUP_INTERVAL_MS) return null;
  const { orphans } = buildStorageReport({
    refs: listImageRefs(deps.db),
    imageFiles: deps.listImageFiles(),
    backupFiles: [],
    databaseBytes: 0,
    now,
  });
  deps.deleteFiles(orphans.uris);
  deps.store.setItemSync(LAST_RUN_KEY, String(now));
  return { count: orphans.count, bytes: orphans.bytes };
}
