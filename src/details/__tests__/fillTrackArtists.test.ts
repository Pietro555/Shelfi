import { eq } from 'drizzle-orm';

import { albums } from '@/db/schema';
import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';
import { addAlbum, getAlbum } from '@/shelf/repository';
import type { NewAlbum, TrackInput } from '@/shelf/types';

import { fillTrackArtists } from '../fillTrackArtists';

let db: ShelfDb;
beforeEach(() => {
  db = createTestDb();
});

const album = (mbid: string | null, tracks: TrackInput[]): NewAlbum => ({
  mbid,
  source: mbid ? 'MUSICBRAINZ' : 'MANUAL',
  title: 'Składanka',
  artists: [{ artist: { name: 'VA' } }],
  tracks,
});
const credits = (id: string) => getAlbum(db, id)!.tracks.map((t) => t.artistCredit);

test('dopisuje wykonawców i zmienia updated_at; drugi raz nie pyta', async () => {
  const id = addAlbum(db, album('r1', [{ position: 1, title: 'A' }, { discNo: 2, position: 1, title: 'B' }]));
  const getRelease = jest.fn(async () =>
    album('r1', [
      { position: 1, title: 'A', artistCredit: 'Kult' },
      { discNo: 2, position: 1, title: 'B', artistCredit: '' },
    ]),
  );
  expect(await fillTrackArtists(db, { getRelease }, undefined, undefined, () => 500)).toEqual({
    missing: 1,
    filled: 1,
    failed: 0,
    lastError: null,
  });
  expect(credits(id)).toEqual(['Kult', '']);
  expect(getAlbum(db, id)!.updatedAt).toBe(500);
  expect((await fillTrackArtists(db, { getRelease })).missing).toBe(0);
  expect(getRelease).toHaveBeenCalledTimes(1);
});

test('zwykła płyta: tylko oznaczona jako sprawdzona, bez zmiany updated_at', async () => {
  const id = addAlbum(db, album('r1', [{ position: 1, title: 'A' }]));
  const getRelease = async () => album('r1', [{ position: 1, title: 'A', artistCredit: '' }]);
  expect(await fillTrackArtists(db, { getRelease })).toMatchObject({ missing: 1, filled: 0 });
  expect(credits(id)).toEqual(['']);
  expect(getAlbum(db, id)!.updatedAt).toBeNull();
});

test('utwory przestawione, z poprawionym tytułem, dodane i z ręcznie wpisanym wykonawcą', async () => {
  const id = addAlbum(
    db,
    album('r1', [
      { position: 1, title: 'B' },
      { position: 2, title: 'A' },
      { position: 3, title: 'Cee' },
      { position: 4, title: 'D', artistCredit: 'Mój' },
      { position: 5, title: 'Bonus' },
    ]),
  );
  const getRelease = async () =>
    album(
      'r1',
      ['A', 'B', 'C', 'D'].map((title, i) => ({ position: i + 1, title, artistCredit: `art ${title}` })),
    );
  await fillTrackArtists(db, { getRelease });
  expect(credits(id)).toEqual(['art B', 'art A', 'art C', 'Mój', '']);
});

test('ten sam tytuł u kilku wykonawców: decyduje pozycja', async () => {
  const id = addAlbum(db, album('r1', [{ position: 1, title: 'Hallelujah' }, { position: 2, title: 'Hallelujah' }]));
  const getRelease = async () =>
    album('r1', [
      { position: 1, title: 'Hallelujah', artistCredit: 'Cohen' },
      { position: 2, title: 'Hallelujah', artistCredit: 'Buckley' },
    ]);
  await fillTrackArtists(db, { getRelease });
  expect(credits(id)).toEqual(['Cohen', 'Buckley']);
});

test('płyty ręczne są pomijane, a przy błędzie płyta zostaje bez zmian', async () => {
  addAlbum(db, album(null, [{ position: 1, title: 'A' }]));
  const id = addAlbum(db, album('r1', [{ position: 1, title: 'A' }]));
  const getRelease = async () => {
    throw new Error('503');
  };
  expect(await fillTrackArtists(db, { getRelease })).toEqual({ missing: 1, filled: 0, failed: 1, lastError: '503' });
  expect(credits(id)).toEqual([null]);
});

test('płyta usunięta z półki w trakcie pobierania', async () => {
  const id = addAlbum(db, album('r1', [{ position: 1, title: 'A' }]));
  const getRelease = async () => {
    db.delete(albums).where(eq(albums.id, id)).run();
    return album('r1', [{ position: 1, title: 'A', artistCredit: 'Kult' }]);
  };
  expect(await fillTrackArtists(db, { getRelease })).toMatchObject({ filled: 0, failed: 0 });
});
