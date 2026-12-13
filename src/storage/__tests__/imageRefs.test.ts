import { eq } from 'drizzle-orm';

import { albums, artists } from '@/db/schema';
import { createTestDb } from '@/db/testing/testDb';
import { addAlbum } from '@/shelf/repository';

import { databaseBytes } from '../databaseSize';
import { clearImages, listImageRefs } from '../imageRefs';

function seed() {
  const db = createTestDb();
  addAlbum(db, {
    source: 'MUSICBRAINZ',
    mbid: 'r1',
    title: 'MB',
    coverPath: 'file:///covers/cover-1.jpg',
    discImagePath: 'file:///covers/disc-1.jpg',
    tracks: [],
    artists: [{ artist: { mbid: 'a1', name: 'Z MB', imagePath: 'file:///covers/artist-1.jpg' } }],
  });
  addAlbum(db, {
    source: 'MANUAL',
    title: 'Ręczna',
    coverPath: 'file:///covers/cover-2.jpg',
    tracks: [],
    artists: [{ artist: { name: 'Ręczny', imagePath: 'file:///covers/restored-9.jpg' } }],
  });
  return db;
}

test('listImageRefs zwraca ścieżki per kategoria i oznacza te z MusicBrainz jako do usunięcia', () => {
  const refs = listImageRefs(seed());
  expect(refs.covers).toEqual(
    expect.arrayContaining([
      { path: 'file:///covers/cover-1.jpg', clearable: true },
      { path: 'file:///covers/cover-2.jpg', clearable: false },
    ]),
  );
  expect(refs.covers).toHaveLength(2);
  expect(refs.discImages).toEqual([{ path: 'file:///covers/disc-1.jpg', clearable: true }]);
  expect(refs.artistImages).toEqual(
    expect.arrayContaining([
      { path: 'file:///covers/artist-1.jpg', clearable: true },
      { path: 'file:///covers/restored-9.jpg', clearable: false },
    ]),
  );
});

test('clearImages(covers) zeruje tylko okładki płyt z MusicBrainz i nie zmienia daty edycji', () => {
  const db = seed();
  const removed = clearImages(db, 'covers');
  expect(removed).toEqual(['file:///covers/cover-1.jpg']);
  const rows = db
    .select({ title: albums.title, coverPath: albums.coverPath, updatedAt: albums.updatedAt })
    .from(albums)
    .all();
  expect(Object.fromEntries(rows.map((r) => [r.title, r.coverPath]))).toEqual({
    MB: null,
    Ręczna: 'file:///covers/cover-2.jpg',
  });
  expect(rows.every((r) => r.updatedAt === null)).toBe(true);
});

test('clearImages(discImages) i (artistImages) zerują swoje kolumny', () => {
  const db = seed();
  expect(clearImages(db, 'discImages')).toEqual(['file:///covers/disc-1.jpg']);
  expect(clearImages(db, 'artistImages')).toEqual(['file:///covers/artist-1.jpg']);
  const imgs = db.select({ name: artists.name, imagePath: artists.imagePath }).from(artists).all();
  expect(Object.fromEntries(imgs.map((r) => [r.name, r.imagePath]))).toEqual({
    'Z MB': null,
    Ręczny: 'file:///covers/restored-9.jpg',
  });
  expect(listImageRefs(db).discImages).toEqual([]);
});

test('plik nadal używany przez inny wiersz nie jest zwracany do skasowania', () => {
  const db = seed();
  db.update(albums).set({ discImagePath: 'file:///covers/cover-1.jpg' }).where(eq(albums.mbid, 'r1')).run();
  addAlbum(db, {
    source: 'MANUAL',
    title: 'Ta sama okładka',
    coverPath: 'file:///covers/cover-1.jpg',
    tracks: [],
    artists: [{ artist: { name: 'Ktoś' } }],
  });
  expect(clearImages(db, 'covers')).toEqual([]);
});

test('adresy zdalne (web) nie są zwracane do skasowania', () => {
  const db = seed();
  db.update(albums).set({ coverPath: 'https://coverartarchive.org/x.jpg' }).where(eq(albums.mbid, 'r1')).run();
  expect(listImageRefs(db).covers.map((r) => r.path)).toContain('https://coverartarchive.org/x.jpg');
  expect(clearImages(db, 'covers')).toEqual([]);
});

test('databaseBytes podaje rozmiar bazy', () => {
  expect(databaseBytes(seed())).toBeGreaterThan(0);
});
