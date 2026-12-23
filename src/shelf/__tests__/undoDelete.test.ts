import { albumArtists, albums, artists, tracks } from '@/db/schema';
import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';

import { deleteAlbums } from '../bulkEdit';
import { addAlbum, getAlbum, listShelf } from '../repository';
import type { NewAlbum } from '../types';
import { restoreAlbums, snapshotAlbums } from '../undoDelete';

function album(overrides: Partial<NewAlbum> = {}): NewAlbum {
  return {
    mbid: null,
    source: 'MANUAL',
    title: 'Płyta',
    artists: [{ artist: { name: 'Artysta' } }],
    tracks: [{ position: 1, title: 'Utwór' }],
    ...overrides,
  };
}

const byKey = (a: unknown, b: unknown) => JSON.stringify(a).localeCompare(JSON.stringify(b));
const dump = (db: ShelfDb) => ({
  albums: db.select().from(albums).all().sort(byKey),
  artists: db.select().from(artists).all().sort(byKey),
  albumArtists: db.select().from(albumArtists).all().sort(byKey),
  tracks: db.select().from(tracks).all().sort(byKey),
});

let db: ShelfDb;
beforeEach(() => {
  db = createTestDb();
});

test('przywraca usunięte płyty dokładnie takie, jakie były (wszystkie tabele i kolumny)', () => {
  const kult = { name: 'Kult', mbid: 'a-kult', bio: 'Zespół', imagePath: 'file:///kult.jpg' };
  const a = addAlbum(
    db,
    album({
      mbid: 'm-1',
      source: 'MUSICBRAINZ',
      title: 'Spokojnie',
      format: 'VINYL',
      speed: 33,
      discColor: 'red',
      favorite: true,
      notes: 'od taty',
      genres: ['rock'],
      coverPath: 'file:///c1.jpg',
      discImagePath: 'file:///d1.jpg',
      shelfOrder: 2,
      artists: [{ artist: kult, joinPhrase: ' & ' }, { artist: { name: 'Gość' } }],
      tracks: [
        { side: 'A', position: 1, title: 'Arahja', lengthMs: 1000 },
        { side: 'B', position: 2, title: 'Tan' },
      ],
    }),
    1000,
  );
  const b = addAlbum(db, album({ title: 'Druga', artists: [{ artist: kult }] }), 2000);
  addAlbum(db, album({ title: 'Zostaje' }), 3000);
  const before = dump(db);

  const snapshot = snapshotAlbums(db, [a, b]);
  deleteAlbums(db, [a, b]);
  expect(listShelf(db)).toHaveLength(1);

  expect(restoreAlbums(db, snapshot)).toBe(2);
  expect(dump(db)).toEqual(before);
});

test('przywraca wiele płyt z setkami utworów', () => {
  const songs = Array.from({ length: 30 }, (_, i) => ({ position: i + 1, title: `Utwór ${i + 1}` }));
  const ids = Array.from({ length: 40 }, (_, i) => addAlbum(db, album({ title: `Płyta ${i}`, tracks: songs })));
  const before = dump(db);
  const snapshot = snapshotAlbums(db, ids);
  deleteAlbums(db, ids);
  expect(restoreAlbums(db, snapshot)).toBe(40);
  expect(dump(db)).toEqual(before);
});

test('płyta dodana ponownie przed cofnięciem nie powstaje drugi raz', () => {
  const again = album({ mbid: 'm-1', source: 'MUSICBRAINZ' });
  const id = addAlbum(db, again);
  const snapshot = snapshotAlbums(db, [id]);
  deleteAlbums(db, [id]);
  addAlbum(db, again);
  expect(restoreAlbums(db, snapshot)).toBe(0);
  expect(listShelf(db)).toHaveLength(1);
});

test.each([
  ['z MusicBrainz', { name: 'Kult', mbid: 'a-kult' }],
  ['ręczny', { name: 'Kult' }],
])('artysta %s dodany w międzyczasie z inną płytą jest użyty zamiast duplikatu', (_, artist) => {
  const id = addAlbum(db, album({ title: 'Stara', artists: [{ artist }] }));
  const snapshot = snapshotAlbums(db, [id]);
  deleteAlbums(db, [id]);
  addAlbum(db, album({ title: 'Nowa', artists: [{ artist }] }));
  expect(restoreAlbums(db, snapshot)).toBe(1);
  expect(db.select().from(artists).all()).toHaveLength(1);
  expect(getAlbum(db, id)?.artistCredit).toBe('Kult');
});
