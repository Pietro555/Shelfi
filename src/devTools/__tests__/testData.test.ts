import { albums } from '@/db/schema';
import { createTestDb } from '@/db/testing/testDb';
import { addAlbum, listShelf } from '@/shelf/repository';

import { addTestData, buildTestAlbums, countTestData, removeTestData } from '../testData';

test('buildTestAlbums: powtarzalne, różnorodne płyty z oznaczeniem test-', () => {
  const list = buildTestAlbums(100, (i) => `file:///covers/test-${i}.jpg`, 1_800_000_000_000);
  expect(list).toHaveLength(100);
  expect(buildTestAlbums(100, () => null, 1_800_000_000_000)).toEqual(
    list.map((e) => ({ ...e, album: { ...e.album, coverPath: null } })),
  );

  const albumsOnly = list.map((e) => e.album);
  expect(albumsOnly.every((a) => a.mbid!.startsWith('test-'))).toBe(true);
  expect(new Set(albumsOnly.map((a) => a.mbid)).size).toBe(100);
  expect(new Set(albumsOnly.map((a) => a.artists[0].artist.name)).size).toBeGreaterThanOrEqual(20);
  expect(new Set(albumsOnly.map((a) => a.format))).toEqual(new Set(['CD', 'VINYL', 'OTHER']));
  expect(albumsOnly.some((a) => a.favorite)).toBe(true);
  expect(albumsOnly.every((a) => a.tracks.length >= 8)).toBe(true);
  expect(albumsOnly[3].coverPath).toBe('file:///covers/test-3.jpg');
  expect(new Set(list.map((e) => e.addedAt)).size).toBeGreaterThan(50);
  expect(Math.max(...list.map((e) => e.addedAt))).toBeLessThanOrEqual(1_800_000_000_000);
});

test('addTestData dodaje płyty, removeTestData usuwa tylko testowe i zwraca ich pliki', () => {
  const db = createTestDb();
  addAlbum(db, { source: 'MANUAL', title: 'Moja', tracks: [], artists: [{ artist: { name: 'Ja' } }] });

  expect(addTestData(db, 30, (i) => `file:///covers/test-${i}.jpg`)).toBe(30);
  expect(countTestData(db)).toBe(30);
  expect(listShelf(db)).toHaveLength(31);

  const files = removeTestData(db);
  expect(files).toHaveLength(30);
  expect(files).toContain('file:///covers/test-0.jpg');
  expect(countTestData(db)).toBe(0);
  expect(db.select({ title: albums.title }).from(albums).all()).toEqual([{ title: 'Moja' }]);
});

test('addTestData drugi raz dokłada kolejne płyty zamiast dublować', () => {
  const db = createTestDb();
  addTestData(db, 10, () => null);
  expect(addTestData(db, 10, () => null)).toBe(10);
  expect(countTestData(db)).toBe(20);
});
