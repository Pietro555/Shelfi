import { createAlbumSplitter } from './albumSplitter';
import { BackupFormatError, NOT_BACKUP, parseBackupAlbum, parseBackupHeader, type BackupHeader } from './parseBackup';
import type { BackupAlbum } from './types';

/** Plik kopii czytany po kawałku; pusty kawałek = koniec. */
export interface BackupReader {
  /** Rozmiar w bajtach (do postępu) albo `null`, gdy nieznany. */
  size: number | null;
  read(): Promise<Uint8Array>;
  close(): void;
}

/** Otwiera kopię od początku (import czyta ją dwa razy: sprawdzenie i właściwe wczytanie). */
export type OpenBackup = () => BackupReader;

/** Część przeczytanego pliku, 0–1. */
export type OnProgress = (fraction: number) => void;

const TRUNCATED = 'Kopia jest niepełna: zapis tego pliku został przerwany. Wybierz inną kopię.';

/**
 * Płyty z kopii po jednej, sprawdzone; w pamięci jest naraz najwyżej kawałek pliku i jedna płyta. Zły albo urwany
 * plik kończy się `BackupFormatError`, więc przed zmianą półki trzeba przeczytać kopię do końca.
 */
export async function* readBackupAlbums(
  open: OpenBackup,
  onProgress?: OnProgress,
  onHeader?: (header: BackupHeader) => void,
): AsyncGenerator<BackupAlbum> {
  const reader = open();
  const splitter = createAlbumSplitter();
  let header: BackupHeader | null = null;
  let bytes = 0;
  let count = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.length === 0) break;
      bytes += chunk.length;
      const albums = splitter.push(chunk);
      if (splitter.rejected()) throw new BackupFormatError(NOT_BACKUP);
      const head = splitter.head();
      if (!header && head !== null) {
        header = parseBackupHeader(head);
        onHeader?.(header);
      }
      for (const text of albums) {
        count++;
        yield parseBackupAlbum(text, count);
      }
      if (reader.size) onProgress?.(Math.min(1, bytes / reader.size));
    }
  } finally {
    reader.close();
  }
  if (!header) throw new BackupFormatError(NOT_BACKUP);
  if (!splitter.complete()) throw new BackupFormatError(TRUNCATED);
}

export interface BackupSummary {
  count: number;
  /** Skrócona kopia: bez obrazów, które można pobrać z internetu. */
  short: boolean;
}

/** Czyta całą kopię i sprawdza każdą płytę, zanim cokolwiek trafi na półkę. */
export async function inspectBackup(open: OpenBackup, onProgress?: OnProgress): Promise<BackupSummary> {
  let count = 0;
  let short = false;
  const albums = readBackupAlbums(open, onProgress, (header) => {
    short = header.images === 'own';
  });
  for await (const album of albums) if (album) count++;
  return { count, short };
}
