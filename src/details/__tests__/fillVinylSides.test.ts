import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';
import { addAlbum, getAlbum, updateAlbum } from '@/shelf/repository';
import type { NewAlbum } from '@/shelf/types';

import { fillVinylSides, vinylSidesMessage } from '../fillVinylSides';

let db: ShelfDb;
beforeEach(() => {
  db = createTestDb();
});

const vinyl = (mbid: string, over: Partial<NewAlbum> = {}): NewAlbum => ({
  mbid,
  source: 'MUSICBRAINZ',
  title: mbid,
  format: 'VINYL',
  artists: [{ artist: { name: 'A' } }],
  tracks: [
    { discNo: 1, position: 1, title: 'Jeden' },
    { discNo: 1, position: 2, title: 'Dwa' },
  ],
  ...over,
});

const fromMb = (over: Partial<NewAlbum> = {}): NewAlbum =>
  vinyl('x', {
    speed: 45,
    speedGuessed: true,
    tracks: [
      { discNo: 1, position: 1, side: 'A', title: 'Jeden' },
      { discNo: 1, position: 2, side: 'B', title: 'Dwa' },
    ],
    ...over,
  });

test('winyl z MB bez stron dostaje strony (po płycie i pozycji) i szacowane obroty', async () => {
  const id = addAlbum(db, vinyl('r1'));
  const report = await fillVinylSides(db, { getRelease: async () => fromMb() });
  expect(report).toEqual({ missing: 1, filled: 1, failed: 0, lastError: null });
  const album = getAlbum(db, id)!;
  expect(album.tracks.map((t) => t.side)).toEqual(['A', 'B']);
  expect(album).toMatchObject({ speed: 45, speedGuessed: true });
});

test('wybrane wcześniej obroty zostają; płyty CD, ręczne i winyle ze stronami są pomijane', async () => {
  const id = addAlbum(db, vinyl('r1'));
  updateAlbum(db, id, { title: 'r1', year: null, label: null, notes: null, format: 'VINYL', speed: 78 });
  addAlbum(db, vinyl('cd', { format: 'CD' }));
  addAlbum(db, vinyl('manual', { source: 'MANUAL', mbid: null }));
  addAlbum(db, vinyl('done', { tracks: [{ position: 1, side: 'A', title: 'x' }] }));
  const getRelease = jest.fn(async () => fromMb());
  const report = await fillVinylSides(db, { getRelease });
  expect(getRelease).toHaveBeenCalledTimes(1);
  expect(report.filled).toBe(1);
  expect(getAlbum(db, id)).toMatchObject({ speed: 78, speedGuessed: false });
});

test('MB bez stron dla płyty: obroty uzupełnione, strony nie; błąd liczony, płyta bez zmian', async () => {
  const a = addAlbum(db, vinyl('r1'));
  const b = addAlbum(db, vinyl('r2'));
  const report = await fillVinylSides(db, {
    getRelease: async (mbid) => {
      if (mbid === 'r2') throw new Error('503');
      return fromMb({ tracks: [{ discNo: 1, position: 1, title: 'Jeden' }] });
    },
  });
  expect(report).toEqual({ missing: 2, filled: 1, failed: 1, lastError: '503' });
  expect(getAlbum(db, a)!.tracks.map((t) => t.side)).toEqual([null, null]);
  expect(getAlbum(db, a)).toMatchObject({ speed: 45, speedGuessed: true });
  expect(getAlbum(db, b)!.speed).toBeNull();
});

test('vinylSidesMessage', () => {
  expect(vinylSidesMessage({ missing: 0, filled: 0, failed: 0, lastError: null })).toBe(
    'Wszystkie winyle z MusicBrainz mają już strony i obroty.',
  );
  expect(vinylSidesMessage({ missing: 3, filled: 1, failed: 1, lastError: '503' })).toBe(
    'Uzupełnione winyle: 1. Bez nowych danych w MusicBrainz: 1. Nie udało się: 1 (503).',
  );
});
