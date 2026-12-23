import { eq, max } from 'drizzle-orm';

import { albums, artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { addAlbum, deleteAlbum } from '@/shelf/repository';

import { readBackupAlbums, type OnProgress, type OpenBackup } from './readBackup';
import type { BackupAlbum, BackupArtist } from './types';

export type ImportMode = 'merge' | 'replace';

interface Files {
  /** Zapisuje obraz z base64 do pliku i zwraca ścieżkę; `own` = zdjęcie użytkownika. */
  saveImage: (base64: string, own: boolean) => string;
  deleteImage: (path: string) => void;
}

export interface ImportResult {
  added: number;
  skipped: number;
  /** `replace`: pliki okładek i zdjęć usuniętych płyt i artystów – do skasowania PO udanym imporcie. */
  removedImagePaths: string[];
}

/** Płyta z kopii z obrazami już zapisanymi w plikach (bez base64). */
interface PreparedAlbum {
  album: Omit<BackupAlbum, 'cover' | 'disc' | 'artists'>;
  coverPath: string | null;
  discImagePath: string | null;
  artists: { artist: Omit<BackupArtist, 'image'>; imagePath: string | null; joinPhrase: string | null }[];
}

/** Obrazy dotychczasowej półki, których skrócona kopia nie ma: po co je kasować i pobierać od nowa. */
interface ShelfImages {
  covers: Map<string, string>;
  discs: Map<string, string>;
  artists: Map<string, string>;
}

/**
 * Import kopii płyta po płycie. Najpierw czyta cały plik i zapisuje obrazy do plików (w pamięci zostają same dane),
 * potem zmienia półkę w jednej transakcji. `merge` pomija płyty już obecne (klucz: `mbid`, a bez niego `id`),
 * `replace` najpierw czyści półkę. Przy błędzie baza zostaje bez zmian, a zapisane już pliki są kasowane.
 */
export async function importBackup(
  db: ShelfDb,
  open: OpenBackup,
  mode: ImportMode,
  files: Files,
  onProgress?: OnProgress,
): Promise<ImportResult> {
  const written = new Set<string>();
  const save = (base64: string | null | undefined, own = false) => {
    if (!base64) return null;
    const path = files.saveImage(base64, own);
    written.add(path);
    return path;
  };

  try {
    let short = false;
    const prepared: PreparedAlbum[] = [];
    let skipped = 0;
    // Zdjęcie artysty: jeden plik na artystę. Kopia niesie je tylko przy jednej płycie (starsze kopie przy każdej),
    // także takiej, która zostanie pominięta. Artysta, który już ma zdjęcie na półce, je zachowuje.
    const artistImages = new Map<string, string>();
    const saveArtistImage = (mbid: string, image: string | null) => {
      if (!image || artistImages.has(mbid)) return;
      if (mode === 'merge' && artistOnShelf(db, mbid)?.imagePath) return;
      artistImages.set(mbid, save(image)!);
    };
    const albumsInFile = readBackupAlbums(open, onProgress, (header) => {
      short = header.images === 'own';
    });
    for await (const { cover, disc, artists: credits, ...album } of albumsInFile) {
      for (const { artist } of credits) if (artist.mbid) saveArtistImage(artist.mbid, artist.image);
      if (mode === 'merge' && findExisting(db, album)) {
        skipped++;
        continue;
      }
      prepared.push({
        album,
        coverPath: save(cover?.base64, cover?.own),
        discImagePath: save(disc?.base64),
        artists: credits.map(({ artist: { image, ...artist }, joinPhrase }) => ({
          artist,
          imagePath: artist.mbid ? null : save(image),
          joinPhrase,
        })),
      });
    }

    const used = new Set<string>();
    const result = db.transaction((tx) => {
      const kept = mode === 'replace' && short ? shelfImages(tx) : null;
      const removed = mode === 'replace' ? clearShelf(tx) : [];
      // Miejsca z kopii stają za płytami już ustawionymi na półce (przy zastąpieniu półka jest pusta).
      const lastOrder = tx.select({ last: max(albums.shelfOrder) }).from(albums).get()?.last ?? 0;
      const markUsed = (path: string | null | undefined) => {
        if (path) used.add(path);
        return path ?? null;
      };
      let added = 0;
      for (const { album: a, coverPath, discImagePath, artists: credits } of prepared) {
        // Ta sama płyta dwa razy w pliku.
        if (findExisting(tx, a)) {
          skipped++;
          continue;
        }
        const key = albumKey(a);
        addAlbum(
          tx,
          {
            id: a.id,
            mbid: a.mbid,
            releaseGroupMbid: a.releaseGroupMbid,
            source: a.source,
            title: a.title,
            year: a.year,
            label: a.label,
            barcode: a.barcode,
            format: a.format,
            notes: a.notes,
            coverPath: markUsed(coverPath ?? kept?.covers.get(key)),
            discImagePath: markUsed(discImagePath ?? kept?.discs.get(key)),
            discColor: a.discColor ?? null,
            genres: a.genres ?? null,
            spotifyUrl: a.spotifyUrl ?? null,
            youtubeUrl: a.youtubeUrl ?? null,
            speed: a.speed ?? null,
            speedGuessed: a.speedGuessed ?? false,
            favorite: a.favorite ?? false,
            catalogNumber: a.catalogNumber ?? null,
            country: a.country ?? null,
            // Bez miejsca w kopii – domyślnie (na końcu, gdy kolejność na półce jest już ustalona).
            ...(a.shelfOrder != null ? { shelfOrder: lastOrder + a.shelfOrder } : {}),
            spineColor: a.spineColor ?? null,
            artists: credits.map(({ artist, imagePath, joinPhrase }) => ({
              artist: {
                ...artist,
                imagePath: markUsed(
                  artist.mbid ? (artistImages.get(artist.mbid) ?? kept?.artists.get(artist.mbid)) : imagePath,
                ),
              },
              joinPhrase,
            })),
            tracks: a.tracks,
          },
          a.addedAt,
        );
        added++;
      }
      return { added, skipped, removedImagePaths: removed.filter((path) => !used.has(path)) };
    });
    for (const path of written) if (!used.has(path)) files.deleteImage(path);
    return result;
  } catch (e) {
    written.forEach(files.deleteImage);
    throw e;
  }
}

type AlbumId = Pick<BackupAlbum, 'id' | 'mbid'>;

const albumKey = (a: AlbumId) => a.mbid ?? a.id;

function findExisting(db: ShelfDb, a: AlbumId) {
  return db
    .select({ id: albums.id })
    .from(albums)
    .where(a.mbid ? eq(albums.mbid, a.mbid) : eq(albums.id, a.id))
    .get();
}

function artistOnShelf(db: ShelfDb, mbid: string) {
  return db.select({ imagePath: artists.imagePath }).from(artists).where(eq(artists.mbid, mbid)).get();
}

function shelfImages(db: ShelfDb): ShelfImages {
  const images: ShelfImages = { covers: new Map(), discs: new Map(), artists: new Map() };
  for (const row of db
    .select({ id: albums.id, mbid: albums.mbid, cover: albums.coverPath, disc: albums.discImagePath })
    .from(albums)
    .all()) {
    if (row.cover) images.covers.set(albumKey(row), row.cover);
    if (row.disc) images.discs.set(albumKey(row), row.disc);
  }
  for (const row of db.select({ mbid: artists.mbid, imagePath: artists.imagePath }).from(artists).all()) {
    if (row.mbid && row.imagePath) images.artists.set(row.mbid, row.imagePath);
  }
  return images;
}

/** Usuwa wszystkie płyty; zwraca pliki ich obrazów i zdjęć artystów. */
function clearShelf(db: ShelfDb): string[] {
  const removed: string[] = [];
  for (const row of db
    .select({ id: albums.id, coverPath: albums.coverPath, discImagePath: albums.discImagePath })
    .from(albums)
    .all()) {
    if (row.coverPath) removed.push(row.coverPath);
    if (row.discImagePath) removed.push(row.discImagePath);
    removed.push(...deleteAlbum(db, row.id));
  }
  return removed;
}
