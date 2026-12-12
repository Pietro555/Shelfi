import { eq } from 'drizzle-orm';

import { albums, artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { addAlbum, deleteAlbum } from '@/shelf/repository';

import type { BackupV1 } from './types';

export type ImportMode = 'merge' | 'replace';

interface Files {
  /** Zapisuje obraz z base64 do pliku i zwraca ścieżkę. */
  saveImage: (base64: string) => string;
  deleteImage: (path: string) => void;
}

export interface ImportResult {
  added: number;
  skipped: number;
  /** `replace`: pliki okładek i zdjęć usuniętych płyt i artystów – do skasowania PO udanym imporcie. */
  removedImagePaths: string[];
}

/**
 * Import kopii w jednej transakcji. `merge` pomija płyty już obecne (klucz: `mbid`, a bez niego `id`),
 * `replace` najpierw czyści półkę. Przy błędzie baza zostaje bez zmian, a zapisane już pliki są kasowane.
 */
export function importBackup(db: ShelfDb, backup: BackupV1, mode: ImportMode, files: Files): ImportResult {
  const written: string[] = [];
  const save = (base64: string | null | undefined) => {
    if (!base64) return null;
    const path = files.saveImage(base64);
    written.push(path);
    return path;
  };

  try {
    return db.transaction((tx) => {
      const removedImagePaths: string[] = [];
      if (mode === 'replace') {
        for (const row of tx.select({ id: albums.id, coverPath: albums.coverPath }).from(albums).all()) {
          if (row.coverPath) removedImagePaths.push(row.coverPath);
          removedImagePaths.push(...deleteAlbum(tx, row.id));
        }
      }

      // Zdjęcie artysty: jeden plik na artystę (w kopii powtarza się przy każdej jego płycie),
      // a artysta, który już ma zdjęcie na półce, je zachowuje.
      const artistImages = new Map<string, string | null>();
      const artistImage = (mbid: string | null | undefined, image: string | null) => {
        if (!mbid) return save(image);
        if (!artistImages.has(mbid)) {
          const onShelf = tx.select({ imagePath: artists.imagePath }).from(artists).where(eq(artists.mbid, mbid)).get();
          artistImages.set(mbid, onShelf?.imagePath ?? save(image));
        }
        return artistImages.get(mbid) ?? null;
      };

      let added = 0;
      let skipped = 0;
      for (const a of backup.albums) {
        const existing = tx
          .select({ id: albums.id })
          .from(albums)
          .where(a.mbid ? eq(albums.mbid, a.mbid) : eq(albums.id, a.id))
          .get();
        if (existing) {
          skipped++;
          continue;
        }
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
            coverPath: save(a.cover?.base64),
            artists: a.artists.map(({ artist: { image, ...artist }, joinPhrase }) => ({
              artist: { ...artist, imagePath: artistImage(artist.mbid, image) },
              joinPhrase,
            })),
            tracks: a.tracks,
          },
          a.addedAt,
        );
        added++;
      }
      return { added, skipped, removedImagePaths };
    });
  } catch (e) {
    written.forEach(files.deleteImage);
    throw e;
  }
}
