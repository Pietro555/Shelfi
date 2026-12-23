import { Directory, File, FileMode, Paths } from 'expo-file-system';

import { coversDir } from '@/covers/coverFiles';
import { newId } from '@/db/id';
import type { ShelfDb } from '@/db/types';

import type { BackupKind } from './exportBackup';
import { OWN_COVER_PREFIX } from './ownCover';
import type { BackupReader } from './readBackup';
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
export function saveImageBase64(base64: string, own = false): string {
  const file = new File(coversDir(), `${own ? OWN_COVER_PREFIX : 'restored-'}${newId()}.jpg`);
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

/** Kawałek pliku czytany naraz przy imporcie. */
const READ_BYTES = 512 * 1024;

/** Czytanie pliku kopii po kawałku (plik w telefonie albo `content://` z systemowego wyboru). */
export function fileReader(file: File): BackupReader {
  const handle = file.open(FileMode.ReadOnly);
  return {
    size: handle.size,
    read: () => handle.readBytes(READ_BYTES),
    close: () => handle.close(),
  };
}

/** Czy plik na pewno jest niepełny: krótszy niż zapisany tekst albo bez zamknięcia listy płyt. */
function isIncomplete(file: File, writtenChars: number): boolean {
  let handle;
  try {
    handle = file.open(FileMode.ReadOnly);
  } catch {
    return false; // folder nie pozwala czytać – nie da się sprawdzić, a sam zapis się powiódł
  }
  try {
    const { size } = handle;
    if (size === null) return false;
    if (size < writtenChars) return true;
    handle.offset = size - 2;
    return String.fromCharCode(...handle.readBytesSync(2)) !== ']}';
  } catch {
    return false;
  } finally {
    handle.close();
  }
}

/**
 * Zapisuje kopię do pustego pliku płyta po płycie i sprawdza, czy plik jest cały. Przy błędzie usuwa niedokończony
 * plik i zgłasza błąd dalej. Zwraca liczbę płyt.
 */
export async function fillBackupFile(db: ShelfDb, file: File, now: Date, kind: BackupKind = 'full'): Promise<number> {
  try {
    const sink = fileSink(file);
    let chars = 0;
    const write = async (text: string) => {
      await sink.write(text);
      chars += text.length;
    };
    const count = await writeBackup(db, readImageBase64, { write }, now, kind);
    if (isIncomplete(file, chars)) {
      throw new Error('plik kopii jest niepełny, sprawdź wolne miejsce');
    }
    return count;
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
