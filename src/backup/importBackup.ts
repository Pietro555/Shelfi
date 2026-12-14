import { eq, max } from 'drizzle-orm';

import { albums, artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { addAlbum, deleteAlbum } from '@/shelf/repository';

import type { Backup } from './types';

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
export function importBackup(db: ShelfDb, backup: Backup, mode: ImportMode, files: Files): ImportResult {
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
        for (const row of tx
          .select({ id: albums.id, coverPath: albums.coverPath, discImagePath: albums.discImagePath })
          .from(albums)
          .all()) {
          if (row.coverPath) removedImagePaths.push(row.coverPath);
          if (row.discImagePath) removedImagePaths.push(row.discImagePath);
          removedImagePaths.push(...deleteAlbum(tx, row.id));
        }
      }

      // Zdjęcie artysty: jeden plik na artystę. Kopia niesie je tylko przy jednej płycie (starsze kopie
      // przy każdej), więc najpierw zbieramy obrazy z całej kopii – także z płyt, które zostaną pominięte.
      // Artysta, który już ma zdjęcie na półce, je zachowuje.
      const imageInBackup = new Map<string, string>();
      for (const a of backup.albums) {
        for (const { artist } of a.artists) {
          if (artist.mbid && artist.image && !imageInBackup.has(artist.mbid)) {
            imageInBackup.set(artist.mbid, artist.image);
          }
        }
      }
      const artistImages = new Map<string, string | null>();
      const artistImage = (mbid: string | null | undefined, image: string | null) => {
        if (!mbid) return save(image);
        if (!artistImages.has(mbid)) {
          const onShelf = tx.select({ imagePath: artists.imagePath }).from(artists).where(eq(artists.mbid, mbid)).get();
          artistImages.set(mbid, onShelf?.imagePath ?? save(imageInBackup.get(mbid)));
        }
        return artistImages.get(mbid) ?? null;
      };

      // Miejsca z kopii stają za płytami już ustawionymi na półce (przy zastąpieniu półka jest pusta).
      const lastOrder = tx.select({ last: max(albums.shelfOrder) }).from(albums).get()?.last ?? 0;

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
            discImagePath: save(a.disc?.base64),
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
