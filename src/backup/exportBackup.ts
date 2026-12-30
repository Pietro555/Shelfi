import type { ShelfDb } from '@/db/types';
import type { DiscColor, VinylSpeed } from '@/shelf/types';
import { parseGenresColumn } from '@/shelf/repository';

import { isOwnCover } from './ownCover';
import type { BackupAlbum, Backup } from './types';

export type ReadImage = (path: string) => Promise<string | null>;

export const BACKUP_VERSION = 7;

/**
 * Pełna kopia ma wszystkie obrazy. Skrócona pomija te, które da się pobrać ponownie (okładki i zdjęcia płyt z Cover
 * Art Archive, zdjęcia artystów z Wikipedii), a zostawia zdjęcia użytkownika i obrazy płyt dodanych ręcznie.
 */
export type BackupKind = 'full' | 'short';

/** Nagłówek kopii (wszystko poza listą płyt). */
export function backupHeader(now: Date, kind: BackupKind = 'full'): Omit<Backup, 'albums'> {
  return {
    app: 'shelfi',
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    ...(kind === 'short' ? { images: 'own' as const } : {}),
  };
}

/**
 * Płyty kopii po jednej, z obrazami w base64 – w pamięci jest naraz tylko bieżąca płyta. `readImage` zwraca
 * base64 pliku albo `null`; brak pliku lub błąd odczytu nie przerywa eksportu (album trafia do kopii bez obrazu).
 */
export async function* backupAlbums(
  db: ShelfDb,
  readImage: ReadImage,
  kind: BackupKind = 'full',
): AsyncGenerator<BackupAlbum> {
  const read = async (path: string | null) => (path ? await readImage(path).catch(() => null) : null);

  const rows = db.query.albums
    .findMany({
      with: {
        albumArtists: { with: { artist: true }, orderBy: (aa, { asc }) => [asc(aa.position)] },
        tracks: { orderBy: (t, { asc }) => [asc(t.discNo), asc(t.position)] },
      },
    })
    .sync();

  // Zdjęcie artysty z mbid zapisujemy tylko przy jego pierwszej płycie; import zbiera je z całej kopii.
  const artistImageSent = new Set<string>();
  const readArtistImage = async (mbid: string | null, path: string | null) => {
    if (mbid) {
      if (kind === 'short') return null;
      if (artistImageSent.has(mbid)) return null;
      artistImageSent.add(mbid);
    }
    return read(path);
  };

  for (const row of rows) {
    const image = await read(row.coverPath);
    const own = row.mbid !== null && image !== null && isOwnCover(row.coverPath!, image);
    const cover = kind === 'short' && row.mbid !== null && !own ? null : image;
    const disc = kind === 'short' && row.mbid !== null ? null : await read(row.discImagePath);
    const artists: BackupAlbum['artists'] = [];
    for (const aa of row.albumArtists) {
      const a = aa.artist;
      artists.push({
        artist: {
          mbid: a.mbid,
          name: a.name,
          sortName: a.sortName,
          type: a.type,
          country: a.country,
          lifeSpan: a.lifeSpan,
          bio: a.bio,
          bioLang: a.bioLang,
          bioSourceUrl: a.bioSourceUrl,
          image: await readArtistImage(a.mbid, a.imagePath),
        },
        joinPhrase: aa.joinPhrase,
      });
    }
    yield {
      id: row.id,
      mbid: row.mbid,
      releaseGroupMbid: row.releaseGroupMbid,
      source: row.source,
      title: row.title,
      year: row.year,
      label: row.label,
      barcode: row.barcode,
      format: row.format,
      addedAt: row.addedAt,
      notes: row.notes,
      cover: cover ? { mime: 'image/jpeg', base64: cover, ...(own ? { own: true as const } : {}) } : null,
      discColor: (row.discColor as DiscColor | null) ?? null,
      disc: disc ? { mime: 'image/jpeg', base64: disc } : null,
      genres: parseGenresColumn(row.genres),
      spotifyUrl: row.spotifyUrl,
      youtubeUrl: row.youtubeUrl,
      speed: row.speed as VinylSpeed | null,
      speedGuessed: row.speedGuessed,
      favorite: row.favorite,
      catalogNumber: row.catalogNumber,
      country: row.country,
      shelfOrder: row.shelfOrder,
      spineColor: row.spineColor,
      artists,
      tracks: row.tracks.map((t) => ({
        discNo: t.discNo,
        ...(t.side ? { side: t.side } : {}),
        position: t.position,
        title: t.title,
        lengthMs: t.lengthMs,
        ...(t.artistCredit !== null ? { artistCredit: t.artistCredit } : {}),
      })),
    };
  }
}

/** Cała półka jako kopia w pamięci (testy i małe kolekcje; do pliku zapisuje `writeBackup`). */
export async function exportBackup(
  db: ShelfDb,
  readImage: ReadImage,
  now: Date = new Date(),
  kind: BackupKind = 'full',
): Promise<Backup> {
  const albums: BackupAlbum[] = [];
  for await (const album of backupAlbums(db, readImage, kind)) albums.push(album);
  return { ...backupHeader(now, kind), albums };
}
