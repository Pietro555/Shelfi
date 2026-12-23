import type { ShelfDb } from '@/db/types';

import { backupAlbums, backupHeader, type BackupKind, type ReadImage } from './exportBackup';

/** Miejsce, do którego kopia jest dopisywana kawałek po kawałku (plik, a w testach tablica). */
export interface BackupSink {
  write(text: string): Promise<void>;
}

/** Małe płyty (bez okładek) łączymy w jeden zapis, żeby nie otwierać pliku setki razy. */
const FLUSH_CHARS = 256 * 1024;

/**
 * Zapisuje kopię do `sink` płyta po płycie: w pamięci jest naraz najwyżej bieżąca płyta i bufor
 * ok. 256 KB zamiast całej kolekcji z okładkami w jednym tekście. Wynik jest tym samym JSON-em co
 * `JSON.stringify(exportBackup(...))`. Zwraca liczbę płyt w kopii.
 */
export async function writeBackup(
  db: ShelfDb,
  readImage: ReadImage,
  sink: BackupSink,
  now: Date = new Date(),
  kind: BackupKind = 'full',
): Promise<number> {
  const header = JSON.stringify(backupHeader(now, kind));
  let buffer = `${header.slice(0, -1)},"albums":[`;
  let count = 0;
  for await (const album of backupAlbums(db, readImage, kind)) {
    const json = JSON.stringify(album);
    if (buffer.length > 0 && buffer.length + json.length > FLUSH_CHARS) {
      await sink.write(buffer);
      buffer = '';
    }
    buffer += (count > 0 ? ',' : '') + json;
    count++;
  }
  await sink.write(`${buffer}]}`);
  return count;
}
