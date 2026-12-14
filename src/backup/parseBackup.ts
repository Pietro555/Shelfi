import { DISC_COLORS } from '@/disc/discColors';
import { isSpineColor } from '@/spineColor/pickColor';

import type { Backup } from './types';

export class BackupFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupFormatError';
  }
}

const VINYL_SPEEDS: unknown[] = [33, 45, 78];

const NOT_BACKUP = 'To nie jest plik kopii Shelfi.';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const isTrack = (t: unknown) =>
  isObject(t) &&
  typeof t.title === 'string' &&
  typeof t.position === 'number' &&
  (t.discNo === undefined || typeof t.discNo === 'number') &&
  (t.side == null || (typeof t.side === 'string' && /^[A-Z]$/.test(t.side))) &&
  (t.lengthMs === undefined || t.lengthMs === null || typeof t.lengthMs === 'number');

const isImage = (v: unknown) => v === null || (isObject(v) && typeof v.base64 === 'string');

/** Odczyt i walidacja pliku kopii. Każda niezgodność to `BackupFormatError` – zanim cokolwiek trafi do bazy. */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupFormatError(NOT_BACKUP);
  }
  if (!isObject(data) || data.app !== 'shelfi' || !Array.isArray(data.albums)) {
    throw new BackupFormatError(NOT_BACKUP);
  }
  if (typeof data.version !== 'number' || !Number.isInteger(data.version) || data.version < 1) {
    throw new BackupFormatError(NOT_BACKUP);
  }
  if (data.version > 6) {
    throw new BackupFormatError('Ta kopia pochodzi z nowszej wersji Shelfi.');
  }
  data.albums.forEach((album, i) => {
    const ok =
      isObject(album) &&
      typeof album.id === 'string' &&
      typeof album.title === 'string' &&
      (album.source === 'MUSICBRAINZ' || album.source === 'MANUAL') &&
      (album.format === 'CD' || album.format === 'VINYL' || album.format === 'OTHER') &&
      (album.speedGuessed === undefined || typeof album.speedGuessed === 'boolean') &&
      (album.favorite === undefined || typeof album.favorite === 'boolean') &&
      isOptionalString(album.catalogNumber) &&
      isOptionalString(album.country) &&
      (album.shelfOrder == null || Number.isInteger(album.shelfOrder)) &&
      typeof album.addedAt === 'number' &&
      isImage(album.cover) &&
      (album.disc === undefined || isImage(album.disc)) &&
      (album.genres == null || (Array.isArray(album.genres) && album.genres.every((g) => typeof g === 'string'))) &&
      isOptionalHttpsUrl(album.spotifyUrl) &&
      isOptionalHttpsUrl(album.youtubeUrl) &&
      Array.isArray(album.artists) &&
      album.artists.every((a) => isObject(a) && isObject(a.artist) && typeof a.artist.name === 'string') &&
      Array.isArray(album.tracks) &&
      album.tracks.every(isTrack);
    if (!ok) {
      throw new BackupFormatError(`Uszkodzony plik kopii (płyta nr ${i + 1}).`);
    }
    // Nieznany kolor (np. z nowszej wersji) nie psuje importu – płyta będzie czarna.
    if (album.discColor !== undefined && !DISC_COLORS.some((c) => c.id === album.discColor)) {
      album.discColor = null;
    }
    // Kolor grzbietu w złym formacie – zostanie policzony od nowa z okładki.
    if (album.spineColor != null && album.spineColor !== '' && !isSpineColor(album.spineColor)) {
      album.spineColor = null;
    }
    // Nieznane obroty – tak samo: „nie wiadomo”.
    if (album.speed != null && !VINYL_SPEEDS.includes(album.speed as number)) {
      album.speed = null;
    }
  });
  return data as unknown as Backup;
}

const isOptionalString = (v: unknown) => v == null || typeof v === 'string';

/** Brak albo adres https (link otwierany przyciskiem – nic innego nie przechodzi). */
function isOptionalHttpsUrl(value: unknown): boolean {
  return value == null || (typeof value === 'string' && value.startsWith('https://'));
}
