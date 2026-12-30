import type { BackupKind } from '@/backup/exportBackup';
import { collectionStamp } from '@/backupReminder/plan';
import { loadBackupState, recordBackup } from '@/backupReminder/reminderStorage';
import type { ShelfDb } from '@/db/types';
import { appLog, errorText } from '@/log/log';
import type { KeyValueStore } from '@/theme/themeStorage';

import { autoBackupFileName, filesToRotate, shouldAutoBackup } from './plan';
import {
  loadAutoBackupSettings,
  loadAutoBackupStatus,
  loadPendingBackup,
  saveAutoBackupStatus,
  savePendingBackup,
} from './settings';

/** Folder kopii (w aplikacji katalog SAF z expo-file-system, w testach atrapa). */
export interface AutoBackupFolder<F> {
  createFile(name: string, mime: string): F;
  list(): { name: string; delete(): void }[];
}

export interface AutoBackupDeps<F> {
  db: ShelfDb;
  store: KeyValueStore;
  openFolder: (uri: string) => AutoBackupFolder<F>;
  /** Nazwa utworzonego pliku (system mógł dopisać „ (1)”). */
  nameOf: (file: F) => string;
  /** Zapisuje kopię do pustego pliku i sprawdza ją (przy błędzie usuwa plik); zwraca liczbę płyt. */
  fill: (db: ShelfDb, file: F, now: Date, kind: BackupKind) => Promise<number>;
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

/** Usuwa kopię, której zapis przerwało zamknięcie aplikacji – wyglądałaby jak najnowsza, a nie da się jej wczytać. */
function removeInterrupted(store: KeyValueStore, folderUri: string, folder: AutoBackupFolder<unknown>): void {
  const pending = loadPendingBackup(store);
  if (!pending) return;
  if (pending.folderUri === folderUri) {
    try {
      folder
        .list()
        .find((e) => e.name === pending.name)
        ?.delete();
    } catch {
      return; // spróbujemy przy następnej kopii
    }
  }
  savePendingBackup(store, null);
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
      removeInterrupted(store, settings.folderUri, folder);
      const file = folder.createFile(autoBackupFileName(now, settings.kind), 'application/json');
      savePendingBackup(store, { folderUri: settings.folderUri, name: deps.nameOf(file) });
      count = await deps.fill(db, file, now, settings.kind);
      savePendingBackup(store, null);
    } catch (e) {
      const message = errorMessage(e);
      appLog.error('kopia', `Automatyczna kopia: ${errorText(e)}`);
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
