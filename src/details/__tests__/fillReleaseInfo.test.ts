import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';
import { addAlbum, getAlbum } from '@/shelf/repository';
import type { NewAlbum } from '@/shelf/types';

import { fillReleaseInfo } from '../fillReleaseInfo';

let db: ShelfDb;
beforeEach(() => {
  db = createTestDb();
});

const album = (mbid: string | null, over: Partial<NewAlbum> = {}): NewAlbum => ({
  mbid,
  source: mbid ? 'MUSICBRAINZ' : 'MANUAL',
  title: mbid ?? 'ręczna',
  artists: [{ artist: { name: 'A' } }],
  tracks: [],
  ...over,
});

const release =
  (over: Partial<NewAlbum> = {}) =>
  async () =>
    album('x', over);

test('płyta z MB bez danych dostaje numer i kraj; brak w MB zapisuje pusty tekst (sprawdzone)', async () => {
  const a = addAlbum(db, album('r1'));
  const b = addAlbum(db, album('r2'));
  const getRelease = jest.fn(async (mbid: string) =>
    mbid === 'r1'
      ? album('r1', { catalogNumber: 'PCS 7088', country: 'GB' })
      : album('r2', { catalogNumber: '', country: '' }),
  );
  const report = await fillReleaseInfo(db, { getRelease });
  expect(report).toEqual({ missing: 2, filled: 1, failed: 0, lastError: null });
  expect(getAlbum(db, a)).toMatchObject({ catalogNumber: 'PCS 7088', country: 'GB' });
  expect(getAlbum(db, b)).toMatchObject({ catalogNumber: '', country: '' });
  // Drugie uruchomienie nie pyta ponownie o sprawdzone płyty.
  getRelease.mockClear();
  expect((await fillReleaseInfo(db, { getRelease })).missing).toBe(0);
  expect(getRelease).not.toHaveBeenCalled();
});

test('wpisane ręcznie pole zostaje, uzupełniane jest tylko brakujące; płyty ręczne są pomijane', async () => {
  const id = addAlbum(db, album('r1', { catalogNumber: 'MOJ-1' }));
  addAlbum(db, album(null));
  const report = await fillReleaseInfo(db, { getRelease: release({ catalogNumber: 'MB-1', country: 'PL' }) });
  expect(report.missing).toBe(1);
  expect(getAlbum(db, id)).toMatchObject({ catalogNumber: 'MOJ-1', country: 'PL' });
});

test('błąd zapytania: płyta bez zmian, raport z błędem', async () => {
  const id = addAlbum(db, album('r1'));
  const report = await fillReleaseInfo(db, {
    getRelease: async () => {
      throw new Error('503');
    },
  });
  expect(report).toEqual({ missing: 1, filled: 0, failed: 1, lastError: '503' });
  expect(getAlbum(db, id)).toMatchObject({ catalogNumber: null, country: null });
});
