import { eq } from 'drizzle-orm';

import { albums } from '@/db/schema';
import { createTestDb } from '@/db/testing/testDb';
import { addAlbum } from '@/shelf/repository';

import { coverFillMessage, fillMissingCovers } from '../fillMissingCovers';

function seed() {
  const db = createTestDb();
  const base = { tracks: [], artists: [{ artist: { name: 'X' } }] };
  addAlbum(db, { ...base, source: 'MUSICBRAINZ', mbid: 'r1', releaseGroupMbid: 'g1', title: 'Bez okładki' });
  addAlbum(db, { ...base, source: 'MUSICBRAINZ', mbid: 'r2', title: 'Brak w CAA' });
  addAlbum(db, { ...base, source: 'MUSICBRAINZ', mbid: 'r3', title: 'Ma okładkę', coverPath: 'file:///c3.jpg' });
  addAlbum(db, { ...base, source: 'MANUAL', title: 'Ręczna' });
  return db;
}

test('pobiera okładki tylko płytom z MusicBrainz bez okładki i nie zmienia daty edycji', async () => {
  const db = seed();
  const asked: string[][] = [];
  const report = await fillMissingCovers(db, {
    downloadCover: async (urls) => {
      asked.push(urls);
      return urls[0].includes('/r1/') ? 'file:///nowa.jpg' : null;
    },
  });

  expect(report).toEqual({ missing: 2, filled: 1, noImage: 1, failed: 0, lastError: null });
  expect(asked).toEqual([
    ['https://coverartarchive.org/release/r1/front-500', 'https://coverartarchive.org/release-group/g1/front-500'],
    ['https://coverartarchive.org/release/r2/front-500'],
  ]);
  const rows = db
    .select({ title: albums.title, coverPath: albums.coverPath, updatedAt: albums.updatedAt })
    .from(albums)
    .all();
  expect(Object.fromEntries(rows.map((r) => [r.title, r.coverPath]))).toEqual({
    'Bez okładki': 'file:///nowa.jpg',
    'Brak w CAA': null,
    'Ma okładkę': 'file:///c3.jpg',
    Ręczna: null,
  });
  expect(rows.every((r) => r.updatedAt === null)).toBe(true);
});

test('komunikaty', () => {
  expect(coverFillMessage({ missing: 0, filled: 0, noImage: 0, failed: 0, lastError: null })).toBe(
    'Wszystkie płyty z MusicBrainz mają już okładki.',
  );
  expect(coverFillMessage({ missing: 3, filled: 2, noImage: 1, failed: 0, lastError: null })).toBe(
    'Uzupełnione okładki: 2. Bez okładki w Cover Art Archive: 1.',
  );
});

test('nie nadpisuje okładki ustawionej w trakcie pobierania i kasuje pobrany plik', async () => {
  const db = seed();
  const discarded: string[] = [];
  const report = await fillMissingCovers(db, {
    downloadCover: async (urls) => {
      if (urls[0].includes('/r1/')) {
        db.update(albums).set({ coverPath: 'file:///wlasna.jpg' }).where(eq(albums.mbid, 'r1')).run();
        return 'file:///pobrana.jpg';
      }
      return null;
    },
    discard: (p) => discarded.push(p),
  });
  expect(report.filled).toBe(0);
  expect(discarded).toEqual(['file:///pobrana.jpg']);
  const row = db.select({ coverPath: albums.coverPath }).from(albums).where(eq(albums.mbid, 'r1')).get();
  expect(row?.coverPath).toBe('file:///wlasna.jpg');
});
