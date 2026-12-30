import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';
import { addAlbum } from '@/shelf/repository';
import type { NewAlbum } from '@/shelf/types';

import { getArtistShelf } from '../artistShelf';

const album = (
  title: string,
  artist: { mbid?: string | null; name: string; imagePath?: string | null },
  extra: Partial<NewAlbum> = {},
): NewAlbum => ({
  source: 'MUSICBRAINZ',
  title,
  artists: [{ artist }],
  tracks: [],
  ...extra,
});

let db: ShelfDb;
beforeEach(() => {
  db = createTestDb();
});

test('płyty artysty (nazwa bez wielkości liter i znaków), identyfikator i zdjęcie artysty', () => {
  addAlbum(db, album('Meteora', { name: 'Linkin Park' }, { source: 'MANUAL', year: 2003 }));
  addAlbum(
    db,
    album(
      'Hybrid Theory',
      { mbid: 'art-lp', name: 'Linkin Park', imagePath: 'file:///lp.jpg' },
      {
        mbid: 'rel-ht',
        releaseGroupMbid: 'rg-ht',
        year: 2000,
        coverPath: 'file:///ht.jpg',
      },
    ),
  );
  addAlbum(db, album('Abbey Road', { mbid: 'art-b', name: 'The Beatles' }));

  const shelf = getArtistShelf(db, 'linkin park');
  expect(shelf.mbid).toBe('art-lp');
  expect(shelf.imagePath).toBe('file:///lp.jpg');
  expect(shelf.name).toBe('Linkin Park');
  expect(shelf.albums).toEqual([
    {
      id: expect.any(String),
      title: 'Hybrid Theory',
      year: 2000,
      coverPath: 'file:///ht.jpg',
      releaseGroupMbid: 'rg-ht',
    },
    { id: expect.any(String), title: 'Meteora', year: 2003, coverPath: null, releaseGroupMbid: null },
  ]);
});

test('artysta tylko z ręcznych płyt nie ma identyfikatora; nieznany artysta = pusta lista', () => {
  addAlbum(db, album('Demo', { name: 'Garażowy Zespół' }, { source: 'MANUAL' }));
  expect(getArtistShelf(db, 'Garażowy Zespół').mbid).toBeNull();
  expect(getArtistShelf(db, 'Nikt')).toEqual({ name: 'Nikt', mbid: null, imagePath: null, albums: [] });
});

test('płyta wspólna jest u każdego z artystów, z jego identyfikatorem i zdjęciem', () => {
  const queen = { mbid: 'art-q', name: 'Queen', imagePath: 'file:///q.jpg' };
  const bowie = { mbid: 'art-b', name: 'David Bowie', imagePath: 'file:///b.jpg' };
  addAlbum(db, album('Jazz', queen, { year: 1978 }));
  addAlbum(
    db,
    album('Under Pressure', queen, { year: 1981, artists: [{ artist: queen, joinPhrase: ' & ' }, { artist: bowie }] }),
  );

  const q = getArtistShelf(db, 'Queen');
  expect(q.albums.map((a) => a.title)).toEqual(['Jazz', 'Under Pressure']);
  expect(q).toMatchObject({ name: 'Queen', mbid: 'art-q', imagePath: 'file:///q.jpg' });

  const b = getArtistShelf(db, 'david bowie');
  expect(b.albums.map((a) => a.title)).toEqual(['Under Pressure']);
  expect(b).toMatchObject({ name: 'David Bowie', mbid: 'art-b', imagePath: 'file:///b.jpg' });
});

test('płyty artysty po roku także wtedy, gdy wspólna jest podpisana innym artystą na początku', () => {
  const abba = { mbid: 'art-a', name: 'ABBA' };
  const bowie = { mbid: 'art-b', name: 'David Bowie' };
  addAlbum(db, album('Low', bowie, { year: 1977 }));
  addAlbum(db, album('Wspólna', abba, { year: 1990, artists: [{ artist: abba }, { artist: bowie }] }));
  expect(getArtistShelf(db, 'David Bowie').albums.map((a) => a.title)).toEqual(['Low', 'Wspólna']);
});
