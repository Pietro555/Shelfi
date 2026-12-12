import type { BackupV1 } from './types';

export class BackupFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupFormatError';
  }
}

const NOT_BACKUP = 'To nie jest plik kopii Shelfi.';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Odczyt i walidacja pliku kopii. Każda niezgodność to `BackupFormatError` – zanim cokolwiek trafi do bazy. */
export function parseBackup(text: string): BackupV1 {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupFormatError(NOT_BACKUP);
  }
  if (!isObject(data) || data.app !== 'shelfi' || !Array.isArray(data.albums)) {
    throw new BackupFormatError(NOT_BACKUP);
  }
  if (typeof data.version !== 'number' || data.version > 1) {
    throw new BackupFormatError('Ta kopia pochodzi z nowszej wersji Shelfi.');
  }
  data.albums.forEach((album, i) => {
    const ok =
      isObject(album) &&
      typeof album.id === 'string' &&
      typeof album.title === 'string' &&
      (album.source === 'MUSICBRAINZ' || album.source === 'MANUAL') &&
      Array.isArray(album.artists) &&
      album.artists.every((a) => isObject(a) && isObject(a.artist) && typeof a.artist.name === 'string') &&
      Array.isArray(album.tracks);
    if (!ok) {
      throw new BackupFormatError(`Uszkodzony plik kopii (płyta nr ${i + 1}).`);
    }
  });
  return data as unknown as BackupV1;
}
