import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';
import { addAlbum } from '@/shelf/repository';
import type { ArtistInput } from '@/shelf/types';

import { findKnownArtist } from '../knownArtist';

let db: ShelfDb;
beforeEach(() => {
  db = createTestDb();
});

function addWithArtist(artist: ArtistInput) {
  addAlbum(db, { source: 'MUSICBRAINZ', title: 'T', artists: [{ artist }], tracks: [] });
}

test('artysta z opisem w bazie – zwraca opis, źródło i zdjęcie z bazy', () => {
  addWithArtist({
    mbid: 'a1',
    name: 'Simon',
    bio: 'Opis',
    bioLang: 'pl',
    bioSourceUrl: 'https://pl.wikipedia.org/wiki/S',
    imagePath: '/files/artist-1.jpg',
  });
  expect(findKnownArtist(db, 'a1')).toEqual({
    bio: 'Opis',
    bioLang: 'pl',
    bioSourceUrl: 'https://pl.wikipedia.org/wiki/S',
    imagePath: '/files/artist-1.jpg',
  });
});

test('artysta w bazie bez opisu – null (pobieramy jak nowego)', () => {
  addWithArtist({ mbid: 'a1', name: 'Simon' });
  expect(findKnownArtist(db, 'a1')).toBeNull();
});

test('nieznany artysta – null', () => {
  expect(findKnownArtist(db, 'nie-ma')).toBeNull();
});
