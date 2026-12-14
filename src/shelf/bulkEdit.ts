import { eq, inArray } from 'drizzle-orm';

import { albums, tracks } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { MAX_GENRES } from '@/musicbrainz/genres';

import { deleteAlbum, parseGenresColumn } from './repository';
import type { AlbumFormat } from './types';

/** Zmiana gatunków wielu płyt: dopisanie, zastąpienie albo usunięcie jednego gatunku. */
export type GenreChange = { add: string[] } | { replace: string[] } | { remove: string };

const key = (genre: string) => genre.trim().toLocaleLowerCase();

/**
 * Nowe gatunki płyty po zmianie (maks. `MAX_GENRES`, bez powtórzeń bez względu na wielkość liter).
 * Usunięcie z płyty bez sprawdzonych gatunków (null) zostawia null.
 */
export function applyGenreChange(current: string[] | null, change: GenreChange): string[] | null {
  if ('replace' in change) return dedupe(change.replace).slice(0, MAX_GENRES);
  if ('remove' in change) return current ? current.filter((g) => key(g) !== key(change.remove)) : current;
  return dedupe([...(current ?? []), ...change.add]).slice(0, MAX_GENRES);
}

function dedupe(genres: string[]): string[] {
  const seen = new Set<string>();
  return genres
    .map((g) => g.trim())
    .filter((g) => {
      if (!g || seen.has(key(g))) return false;
      seen.add(key(g));
      return true;
    });
}

/**
 * Ustawia format wielu płyt (jedna transakcja). Przy CD/Inne kasuje obroty, kolor płyty i strony utworów,
 * tak samo jak zapis formularza edycji. Zwraca liczbę zmienionych płyt (te z tym formatem są pomijane).
 */
export function setAlbumsFormat(db: ShelfDb, ids: string[], format: AlbumFormat, now: number = Date.now()): number {
  if (ids.length === 0) return 0;
  return db.transaction((tx) => {
    const toChange = tx
      .select({ id: albums.id, format: albums.format })
      .from(albums)
      .where(inArray(albums.id, ids))
      .all()
      .filter((row) => row.format !== format)
      .map((row) => row.id);
    if (toChange.length === 0) return 0;
    const vinyl = format === 'VINYL';
    tx.update(albums)
      .set({
        format,
        ...(vinyl ? {} : { speed: null, speedGuessed: false, discColor: null }),
        updatedAt: now,
      })
      .where(inArray(albums.id, toChange))
      .run();
    if (!vinyl) {
      tx.update(tracks).set({ side: null }).where(inArray(tracks.albumId, toChange)).run();
    }
    return toChange.length;
  });
}

/**
 * Zmienia gatunki wielu płyt (jedna transakcja). `changed` – płyty, których gatunki się zmieniły;
 * `full` – płyty pominięte przy dopisywaniu, bo mają już komplet gatunków.
 */
export function changeAlbumsGenres(
  db: ShelfDb,
  ids: string[],
  change: GenreChange,
  now: number = Date.now(),
): { changed: number; full: number } {
  if (ids.length === 0) return { changed: 0, full: 0 };
  return db.transaction((tx) => {
    const rows = tx.select({ id: albums.id, genres: albums.genres }).from(albums).where(inArray(albums.id, ids)).all();
    let changed = 0;
    let full = 0;
    for (const row of rows) {
      const current = parseGenresColumn(row.genres);
      const next = applyGenreChange(current, change);
      if (next === null || (current !== null && sameList(current, next))) {
        if ('add' in change && current !== null && current.length >= MAX_GENRES) {
          const missing = change.add.some((g) => g.trim() && !current.some((c) => key(c) === key(g)));
          if (missing) full++;
        }
        continue;
      }
      tx.update(albums)
        .set({ genres: JSON.stringify(next), updatedAt: now })
        .where(eq(albums.id, row.id))
        .run();
      changed++;
    }
    return { changed, full };
  });
}

function sameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((g, i) => g === b[i]);
}

/**
 * Usuwa płyty jedna po drugiej (`deleteAlbum` – każda we własnej transakcji, z osieroconymi artystami).
 * Zwraca pliki do skasowania: okładki, zdjęcia płyt i zdjęcia usuniętych artystów.
 */
export function deleteAlbums(db: ShelfDb, ids: string[]): string[] {
  if (ids.length === 0) return [];
  const files = db
    .select({ cover: albums.coverPath, disc: albums.discImagePath })
    .from(albums)
    .where(inArray(albums.id, ids))
    .all()
    .flatMap((row) => [row.cover, row.disc])
    .filter((p): p is string => p !== null);
  for (const id of ids) {
    files.push(...deleteAlbum(db, id));
  }
  return files;
}
