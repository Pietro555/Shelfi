import { collectionStamp } from '@/backupReminder/plan';
import { loadBackupState, recordBackup } from '@/backupReminder/reminderStorage';
import type { ShelfDb } from '@/db/types';
import type { KeyValueStore } from '@/theme/themeStorage';

import { autoBackupFileName, filesToRotate, shouldAutoBackup } from './plan';
import { loadAutoBackupSettings, loadAutoBackupStatus, saveAutoBackupStatus } from './settings';

/** Folder kopii (w aplikacji katalog SAF z expo-file-system, w testach atrapa). */
export interface AutoBackupFolder<F> {
  createFile(name: string, mime: string): F;
  list(): { name: string; delete(): void }[];
}

export interface AutoBackupDeps<F> {
  db: ShelfDb;
  store: KeyValueStore;
  openFolder: (uri: string) => AutoBackupFolder<F>;
  /** Zapisuje kopię do pustego pliku (przy błędzie usuwa go); zwraca liczbę płyt. */
  fill: (db: ShelfDb, file: F, now: Date) => Promise<number>;
  now?: () => Date;
}

export type AutoBackupResult =
  | { kind: 'done'; count: number; at: number }
  | { kind: 'skipped' }
  | { kind: 'busy' }
  | { kind: 'error'; message: string };

let running = false;

function errorMessage(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e);
  if (/SecurityException|permission|not found|does not exist|No such/i.test(text)) {
    return 'Brak dostępu do folderu kopii. Wybierz go ponownie.';
  }
  return `Nie udało się zapisać kopii: ${text}`;
}

/**
 * Automatyczna kopia: gdy należy (albo `force` – „Zrób kopię teraz”) zapisuje plik `shelfi-auto-…json`
 * w wybranym folderze, usuwa najstarsze automatyczne kopie ponad limit i zapamiętuje stan kolekcji
 * (przypomnienie o kopii liczy ją jak każdą inną). Naraz działa jedna kopia.
 */
export async function runAutoBackup<F>(
  deps: AutoBackupDeps<F>,
  { force = false }: { force?: boolean } = {},
): Promise<AutoBackupResult> {
  const { db, store } = deps;
  const now = deps.now?.() ?? new Date();
  const settings = loadAutoBackupSettings(store);
  if (!settings.folderUri) return { kind: 'skipped' };
  if (!force && !shouldAutoBackup(settings, loadBackupState(store), collectionStamp(db), now.getTime())) {
    return { kind: 'skipped' };
  }
  if (running) return { kind: 'busy' };
  running = true;
  try {
    let count: number;
    let folder: AutoBackupFolder<F>;
    try {
      folder = deps.openFolder(settings.folderUri);
      const file = folder.createFile(autoBackupFileName(now), 'application/json');
      count = await deps.fill(db, file, now);
    } catch (e) {
      const message = errorMessage(e);
      saveAutoBackupStatus(store, { ...loadAutoBackupStatus(store), error: message });
      return { kind: 'error', message };
    }
    try {
      const entries = folder.list();
      for (const name of filesToRotate(entries.map((e) => e.name), settings.keep)) {
        try {
          entries.find((e) => e.name === name)?.delete();
        } catch {
          // zostanie usunięta przy następnej kopii
        }
      }
    } catch {
      // rotacja to dodatek – kopia jest zapisana
    }
    recordBackup(store, db, now.getTime());
    saveAutoBackupStatus(store, { lastAt: now.getTime(), lastCount: count, error: null });
    return { kind: 'done', count, at: now.getTime() };
  } finally {
    running = false;
  }
}
