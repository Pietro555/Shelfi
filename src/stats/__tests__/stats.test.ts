import { createTestDb } from '@/db/testing/testDb';
import { addAlbum, listShelf } from '@/shelf/repository';
import type { NewAlbum } from '@/shelf/types';

import { computeStats, countArtists, decadeLabel, topArtists } from '../stats';

const album = (title: string, artists: string[], year: number | null, format: NewAlbum['format'] = 'CD'): NewAlbum => ({
  source: 'MANUAL',
  title,
  year,
  format,
  artists: artists.map((name) => ({ artist: { mbid: `mb-${name}`, name } })),
  tracks: [],
});

function seeded() {
  const db = createTestDb();
  addAlbum(db, album('A1', ['Queen'], 1975));
  addAlbum(db, album('A2', ['Queen'], 1977, 'VINYL'));
  addAlbum(db, album('A3', ['Queen', 'David Bowie'], 1981));
  addAlbum(db, album('A4', ['Abba'], 1979, 'VINYL'));
  addAlbum(db, album('A5', ['Ćma'], null));
  addAlbum(db, album('A6', ['Bowie Tribute'], 2003));
  return db;
}

test('decadeLabel', () => {
  expect(decadeLabel(1970)).toBe('lata 70.');
  expect(decadeLabel(1900)).toBe('lata 1900.');
  expect(decadeLabel(2000)).toBe('lata 2000.');
  expect(decadeLabel(2010)).toBe('lata 2010.');
});

test('topArtists liczy płytę każdemu wykonawcy z duetu, malejąco, remis alfabetycznie (pl)', () => {
  expect(topArtists(seeded())).toEqual([
    { name: 'Queen', count: 3 },
    { name: 'Abba', count: 1 },
    { name: 'Bowie Tribute', count: 1 },
    { name: 'Ćma', count: 1 },
    { name: 'David Bowie', count: 1 },
  ]);
  expect(topArtists(seeded(), 2)).toHaveLength(2);
});

test('countArtists liczy artystów z płytami', () => {
  expect(countArtists(seeded())).toBe(5);
});

test('computeStats: płyty, formaty, dekady rosnąco i bez roku', () => {
  expect(computeStats(listShelf(seeded()))).toEqual({
    total: 6,
    cd: 4,
    vinyl: 2,
    other: 0,
    decades: [
      { decade: 1970, count: 3 },
      { decade: 1980, count: 1 },
      { decade: 2000, count: 1 },
    ],
    noYear: 1,
  });
});

test('pusta półka → zera', () => {
  const db = createTestDb();
  expect(computeStats(listShelf(db))).toEqual({ total: 0, cd: 0, vinyl: 0, other: 0, decades: [], noYear: 0 });
  expect(topArtists(db)).toEqual([]);
  expect(countArtists(db)).toBe(0);
});

test('ręcznie dodane płyty tego samego artysty (bez mbid, różna wielkość liter) liczą się jednemu artyście', () => {
  const db = createTestDb();
  const manual = (title: string, name: string): NewAlbum => ({
    source: 'MANUAL',
    title,
    artists: [{ artist: { name } }],
    tracks: [],
  });
  addAlbum(db, manual('M1', 'Pink Floyd'));
  addAlbum(db, manual('M2', 'Pink Floyd'));
  addAlbum(db, manual('M3', 'pink floyd'));
  addAlbum(db, manual('M4', 'Queen'));
  expect(topArtists(db)).toEqual([
    { name: 'Pink Floyd', count: 3 },
    { name: 'Queen', count: 1 },
  ]);
  expect(countArtists(db)).toBe(2);
});

test('computeStats liczy format Inne', () => {
  const item = { id: 'x', title: 'X', artistCredit: 'A', year: null, coverPath: null, addedAt: 0, artistImagePath: null };
  const stats = computeStats([
    { ...item, format: 'OTHER' },
    { ...item, format: 'CD' },
  ]);
  expect(stats).toMatchObject({ total: 2, cd: 1, vinyl: 0, other: 1 });
});
