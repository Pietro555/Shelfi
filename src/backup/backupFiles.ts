import { Directory, File, Paths } from 'expo-file-system';

import { coversDir } from '@/covers/coverFiles';
import { newId } from '@/db/id';
import type { ShelfDb } from '@/db/types';

import { writeBackup, type BackupSink } from './writeBackup';

/** base64 lokalnego pliku obrazu albo `null` (adres zdalny, brak pliku). */
export async function readImageBase64(path: string): Promise<string | null> {
  if (!path.startsWith('file:')) {
    return null;
  }
  const file = new File(path);
  return file.exists ? await file.base64() : null;
}

/** Zapisuje obraz z kopii do katalogu okładek i zwraca ścieżkę. */
export function saveImageBase64(base64: string): string {
  const file = new File(coversDir(), `restored-${newId()}.jpg`);
  file.writeSync(base64, { encoding: 'base64' });
  return file.uri;
}

export function backupFileName(date: Date): string {
  return `shelfi-kopia-${date.toISOString().slice(0, 10)}.json`;
}

/** Dopisywanie do pliku (zwykłego albo w folderze SAF) – każdy kawałek kopii osobnym zapisem. */
export function fileSink(file: File): BackupSink {
  return { write: (text) => file.write(text, { append: true }) };
}

/**
 * Zapisuje kopię do pustego pliku płyta po płycie. Przy błędzie usuwa niedokończony plik i zgłasza błąd dalej.
 * Zwraca liczbę płyt.
 */
export async function fillBackupFile(db: ShelfDb, file: File, now: Date): Promise<number> {
  try {
    return await writeBackup(db, readImageBase64, fileSink(file), now);
  } catch (e) {
    try {
      if (file.exists) file.delete();
    } catch {
      // Plik zostaje – i tak zgłaszamy pierwotny błąd.
    }
    throw e;
  }
}

/** Plik kopii w katalogu tymczasowym: `shelfi-kopia-RRRR-MM-DD.json`. */
export async function writeBackupFile(db: ShelfDb, date: Date): Promise<{ file: File; count: number }> {
  const file = new File(Paths.cache, backupFileName(date));
  if (file.exists) {
    file.delete();
  }
  file.create();
  const count = await fillBackupFile(db, file, date);
  return { file, count };
}

/** Systemowy wybór folderu; `null`, gdy użytkownik anulował. Android zapamiętuje dostęp do folderu na stałe. */
export async function pickFolder(): Promise<Directory | null> {
  try {
    return await Directory.pickDirectoryAsync();
  } catch (e) {
    // expo-file-system zgłasza anulowanie jako PickerCancelledException (kod ERR_PICKER_CANCELLED).
    const err = e as { code?: string; message?: string };
    if (err.code === 'ERR_PICKER_CANCELLED' || /cancel/i.test(err.message ?? '')) {
      return null;
    }
    throw e;
  }
}

/**
 * Zapisuje kopię bezpośrednio w folderze wybranym przez użytkownika (systemowy wybór folderu, np. Pobrane).
 * Zwraca adres pliku i liczbę płyt albo `null`, gdy użytkownik anulował wybór.
 */
export async function saveBackupToFolder(db: ShelfDb, date: Date): Promise<{ uri: string; count: number } | null> {
  const dir = await pickFolder();
  if (!dir) {
    return null;
  }
  const file = dir.createFile(backupFileName(date), 'application/json');
  const count = await fillBackupFile(db, file, date);
  return { uri: file.uri, count };
}
