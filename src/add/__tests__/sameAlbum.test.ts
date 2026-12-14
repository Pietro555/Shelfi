import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';
import { addAlbum } from '@/shelf/repository';
import type { NewAlbum } from '@/shelf/types';

import { findSameAlbum, ownedReleaseGroups, sameAlbumLabel } from '../sameAlbum';

const album = (title: string, extra: Partial<NewAlbum> = {}): NewAlbum => ({
  source: 'MUSICBRAINZ',
  title,
  artists: [{ artist: { name: 'Artysta' } }],
  tracks: [],
  ...extra,
});

let db: ShelfDb;
beforeEach(() => {
  db = createTestDb();
});

test('wydania z tej samej grupy, to samo wydanie osobno, posortowane po roku', () => {
  addAlbum(db, album('Abbey Road', { mbid: 'r-lp', releaseGroupMbid: 'rg', format: 'VINYL', year: 2019 }), 2);
  addAlbum(db, album('Abbey Road', { mbid: 'r-cd', releaseGroupMbid: 'rg', format: 'CD', year: 1987 }), 1);
  addAlbum(db, album('Let It Be', { mbid: 'r-x', releaseGroupMbid: 'rg-other' }));
  addAlbum(db, album('Abbey Road', { source: 'MANUAL' }));

  const other = findSameAlbum(db, { mbid: 'r-new', releaseGroupMbid: 'rg' });
  expect(other.exact).toBeNull();
  expect(other.editions.map((e) => [e.format, e.year])).toEqual([
    ['CD', 1987],
    ['VINYL', 2019],
  ]);

  const same = findSameAlbum(db, { mbid: 'r-cd', releaseGroupMbid: 'rg' });
  expect(same.exact).toEqual(expect.objectContaining({ format: 'CD', year: 1987 }));
  expect(same.editions.map((e) => e.format)).toEqual(['VINYL']);
});

test('bez grupy wydań i bez identyfikatora: nic', () => {
  addAlbum(db, album('Abbey Road', { mbid: 'r-cd', releaseGroupMbid: 'rg' }));
  expect(findSameAlbum(db, { mbid: null, releaseGroupMbid: null })).toEqual({ exact: null, editions: [] });
});

test('etykieta wydań: nośnik i rok', () => {
  expect(
    sameAlbumLabel([
      { id: '1', format: 'CD', year: 2004 },
      { id: '2', format: 'VINYL', year: null },
      { id: '3', format: 'OTHER', year: 1999 },
    ]),
  ).toBe('CD (2004), Winyl, Inne (1999)');
});

test('grupy wydań na półce', () => {
  addAlbum(db, album('A', { mbid: 'r1', releaseGroupMbid: 'rg1' }));
  addAlbum(db, album('B', { mbid: 'r2', releaseGroupMbid: 'rg2' }));
  addAlbum(db, album('C', { source: 'MANUAL' }));
  expect(ownedReleaseGroups(db)).toEqual(new Set(['rg1', 'rg2']));
});
