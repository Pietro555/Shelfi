import { Directory, File, Paths } from 'expo-file-system';

import { coversDir } from '@/covers/coverFiles';
import { newId } from '@/db/id';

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

function backupFileName(date: Date): string {
  return `shelfi-kopia-${date.toISOString().slice(0, 10)}.json`;
}

/** Plik kopii w katalogu tymczasowym: `shelfi-kopia-RRRR-MM-DD.json`. */
export function writeBackupFile(json: string, date: Date): File {
  const file = new File(Paths.cache, backupFileName(date));
  if (file.exists) {
    file.delete();
  }
  file.writeSync(json);
  return file;
}

/**
 * Zapisuje kopię bezpośrednio w folderze wybranym przez użytkownika (systemowy wybór folderu, np. Pobrane).
 * Zwraca adres pliku albo `null`, gdy użytkownik anulował wybór.
 */
export async function saveBackupToFolder(json: string, date: Date): Promise<string | null> {
  let dir: Directory;
  try {
    dir = await Directory.pickDirectoryAsync();
  } catch (e) {
    // expo-file-system zgłasza anulowanie jako PickerCancelledException (kod ERR_PICKER_CANCELLED).
    const err = e as { code?: string; message?: string };
    if (err.code === 'ERR_PICKER_CANCELLED' || /cancel/i.test(err.message ?? '')) {
      return null;
    }
    throw e;
  }
  const file = dir.createFile(backupFileName(date), 'application/json');
  file.writeSync(json);
  return file.uri;
}
