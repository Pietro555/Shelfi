import { like } from 'drizzle-orm';

import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { deleteAlbums } from '@/shelf/bulkEdit';
import { addAlbum } from '@/shelf/repository';
import type { AlbumFormat, NewAlbum } from '@/shelf/types';

/** Znacznik płyt testowych: mbid płyty i artysty zaczyna się od tego. */
export const TEST_PREFIX = 'test-';

const FIRST = ['Czarne', 'Nocne', 'Złote', 'Ciche', 'Elektryczne', 'Leśne', 'Miejskie', 'Zimne', 'Dzikie', 'Szklane'];
const SECOND = ['Słonie', 'Echo', 'Fale', 'Psy', 'Lustra', 'Ognie', 'Ptaki', 'Kable', 'Drzewa', 'Sny', 'Koła'];
const WORDS = ['Pora', 'deszczu', 'Ostatni', 'pociąg', 'Nad', 'morzem', 'Bez', 'końca', 'Dom', 'światło', 'Żółw', 'noc'];
const GENRES = ['rock', 'pop', 'jazz', 'metal', 'blues', 'hip hop', 'electronic', 'classical', 'punk', 'folk', 'soul'];
const LABELS = ['Polskie Nagrania', 'Sony Music', 'Universal', 'Warner', 'Mystic', 'Kayax', 'Asfalt', 'Pomaton'];

const DAY = 24 * 60 * 60_000;

/** Prosty generator liczb (powtarzalne dane przy tym samym ziarnie). */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const pick = <T>(list: readonly T[], r: () => number): T => list[Math.floor(r() * list.length)];

function title(r: () => number): string {
  const n = 1 + Math.floor(r() * 3);
  return Array.from({ length: n }, () => pick(WORDS, r)).join(' ');
}

/**
 * Płyty testowe do sprawdzania płynności przy dużej kolekcji: ok. 4 płyty na artystę, różne gatunki, lata,
 * formaty i daty dodania z ostatnich dwóch lat. `start` – numer pierwszej płyty (kolejne dodanie dokłada).
 */
export function buildTestAlbums(
  count: number,
  coverPathFor: (index: number) => string | null,
  now: number,
  start = 0,
): { album: NewAlbum; addedAt: number }[] {
  return Array.from({ length: count }, (_, k) => {
    const i = start + k;
    const r = random(i + 1);
    const artistNo = Math.floor(i / 4) + (i % 4 === 3 ? 7 : 0);
    const artist = `${FIRST[artistNo % FIRST.length]} ${SECOND[Math.floor(artistNo / FIRST.length) % SECOND.length]}`;
    const format: AlbumFormat = i % 20 === 19 ? 'OTHER' : i % 5 === 0 ? 'VINYL' : 'CD';
    const genres = [pick(GENRES, r), pick(GENRES, r)].filter((g, n, all) => all.indexOf(g) === n);
    const trackCount = 8 + Math.floor(r() * 7);
    const album: NewAlbum = {
      mbid: `${TEST_PREFIX}album-${i}`,
      source: 'MUSICBRAINZ',
      title: `${title(r)} ${i + 1}`,
      year: r() < 0.05 ? null : 1955 + Math.floor(r() * 70),
      label: pick(LABELS, r),
      format,
      speed: format === 'VINYL' ? 33 : null,
      genres,
      favorite: i % 15 === 0,
      coverPath: coverPathFor(i),
      artists: [{ artist: { mbid: `${TEST_PREFIX}artist-${artistNo}`, name: artist } }],
      tracks: Array.from({ length: trackCount }, (_, t) => ({
        position: t + 1,
        title: title(r),
        lengthMs: 120_000 + Math.floor(r() * 300_000),
      })),
    };
    return { album, addedAt: now - Math.floor(r() * 730) * DAY - (i % 1000) * 1000 };
  });
}

/** Liczba płyt testowych na półce. */
export function countTestData(db: ShelfDb): number {
  return db.select({ id: albums.id }).from(albums).where(like(albums.mbid, `${TEST_PREFIX}%`)).all().length;
}

/** Dodaje `count` kolejnych płyt testowych w jednej transakcji. Zwraca liczbę dodanych. */
export function addTestData(
  db: ShelfDb,
  count: number,
  coverPathFor: (index: number) => string | null,
  now: number = Date.now(),
): number {
  const start = countTestData(db);
  const list = buildTestAlbums(count, (i) => coverPathFor(i - start), now, start);
  db.transaction((tx) => {
    for (const { album, addedAt } of list) addAlbum(tx as unknown as ShelfDb, album, addedAt);
  });
  return list.length;
}

/** Usuwa wszystkie płyty testowe (i ich artystów). Zwraca pliki do skasowania. */
export function removeTestData(db: ShelfDb): string[] {
  const ids = db
    .select({ id: albums.id })
    .from(albums)
    .where(like(albums.mbid, `${TEST_PREFIX}%`))
    .all()
    .map((row) => row.id);
  return deleteAlbums(db, ids);
}
