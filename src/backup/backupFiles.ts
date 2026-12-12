import { File, Paths } from 'expo-file-system';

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

/** Plik kopii w katalogu tymczasowym: `shelfi-kopia-RRRR-MM-DD.json`. */
export function writeBackupFile(json: string, date: Date): File {
  const day = date.toISOString().slice(0, 10);
  const file = new File(Paths.cache, `shelfi-kopia-${day}.json`);
  if (file.exists) {
    file.delete();
  }
  file.writeSync(json);
  return file;
}
