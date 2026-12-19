import { and, inArray, isNotNull } from 'drizzle-orm';

import { albums, artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';

/** Kategorie obrazów zapisanych w folderze okładek. */
export type ImageKind = 'covers' | 'discImages' | 'artistImages';

export const IMAGE_KINDS: ImageKind[] = ['covers', 'discImages', 'artistImages'];

export interface ImageRef {
  path: string;
  /** Da się pobrać ponownie (płyta/artysta z MusicBrainz), więc wolno usunąć. */
  clearable: boolean;
}

function rows(db: ShelfDb, kind: ImageKind): { path: string | null; mbid: string | null }[] {
  switch (kind) {
    case 'covers':
      return db.select({ path: albums.coverPath, mbid: albums.mbid }).from(albums).all();
    case 'discImages':
      return db.select({ path: albums.discImagePath, mbid: albums.mbid }).from(albums).all();
    case 'artistImages':
      return db.select({ path: artists.imagePath, mbid: artists.mbid }).from(artists).all();
  }
}

/** Ścieżki obrazów zapisane w bazie, osobno dla każdej kategorii. */
export function listImageRefs(db: ShelfDb): Record<ImageKind, ImageRef[]> {
  const refs = {} as Record<ImageKind, ImageRef[]>;
  for (const kind of IMAGE_KINDS) {
    refs[kind] = rows(db, kind)
      .filter((r): r is { path: string; mbid: string | null } => r.path !== null)
      .map((r) => ({ path: r.path, clearable: r.mbid !== null }));
  }
  return refs;
}

/**
 * Usuwa z bazy obrazy kategorii, które da się pobrać ponownie (wiersze z mbid). Nie zmienia `updated_at`.
 * Zwraca lokalne pliki (`file:`), których żaden wiersz już nie używa – kasuje je wywołujący.
 */
export function clearImages(db: ShelfDb, kind: ImageKind): string[] {
  const cleared = db.transaction((tx) => {
    const before = listImageRefs(tx as unknown as ShelfDb)
      [kind].filter((r) => r.clearable)
      .map((r) => r.path);
    switch (kind) {
      case 'covers':
        tx.update(albums)
          .set({ coverPath: null })
          .where(and(isNotNull(albums.mbid), isNotNull(albums.coverPath)))
          .run();
        break;
      case 'discImages':
        tx.update(albums)
          .set({ discImagePath: null })
          .where(and(isNotNull(albums.mbid), isNotNull(albums.discImagePath)))
          .run();
        break;
      case 'artistImages':
        tx.update(artists)
          .set({ imagePath: null })
          .where(and(isNotNull(artists.mbid), isNotNull(artists.imagePath)))
          .run();
        break;
    }
    return before;
  });
  const stillUsed = new Set(
    Object.values(listImageRefs(db))
      .flat()
      .map((r) => r.path),
  );
  return [...new Set(cleared)].filter((p) => p.startsWith('file:') && !stillUsed.has(p));
}

/**
 * Czyści w bazie ścieżki plików, których nie ma na dysku (wszystkie kategorie, także płyty ręczne – pliku i tak
 * już nie ma). Płyty z MusicBrainz dostaną obraz ponownie w „Uzupełnij dane płyt”. Nie zmienia `updated_at`.
 * Zwraca liczbę zmienionych pól.
 */
export function clearMissingImages(db: ShelfDb, paths: string[]): number {
  if (paths.length === 0) return 0;
  return db.transaction((tx): number => {
    const covers = tx.update(albums).set({ coverPath: null }).where(inArray(albums.coverPath, paths)).run();
    const discs = tx.update(albums).set({ discImagePath: null }).where(inArray(albums.discImagePath, paths)).run();
    const people = tx.update(artists).set({ imagePath: null }).where(inArray(artists.imagePath, paths)).run();
    return changes(covers) + changes(discs) + changes(people);
  });
}

/** Liczba zmienionych wierszy: better-sqlite3 (`changes`) i expo-sqlite (`changes`) mają to samo pole. */
function changes(result: unknown): number {
  const n = (result as { changes?: number } | null)?.changes;
  return typeof n === 'number' ? n : 0;
}
