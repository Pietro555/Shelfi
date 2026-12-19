import { eq } from 'drizzle-orm';

import { albums, artists } from '@/db/schema';
import { createTestDb } from '@/db/testing/testDb';
import { addAlbum } from '@/shelf/repository';

import { clearMissingImages } from '../imageRefs';

test('clearMissingImages czyści wskazane ścieżki we wszystkich kategoriach, także w płytach ręcznych', () => {
  const db = createTestDb();
  const mb = addAlbum(
    db,
    {
      source: 'MUSICBRAINZ',
      mbid: 'r1',
      title: 'MB',
      coverPath: 'file:///covers/brak-1.jpg',
      discImagePath: 'file:///covers/jest-1.jpg',
      tracks: [],
      artists: [{ artist: { mbid: 'a1', name: 'A', imagePath: 'file:///covers/brak-2.jpg' } }],
    },
    1000,
  );
  const manual = addAlbum(
    db,
    {
      source: 'MANUAL',
      title: 'Ręczna',
      coverPath: 'file:///covers/brak-3.jpg',
      tracks: [],
      artists: [{ artist: { name: 'B', imagePath: 'file:///covers/jest-2.jpg' } }],
    },
    1000,
  );

  const cleared = clearMissingImages(db, [
    'file:///covers/brak-1.jpg',
    'file:///covers/brak-2.jpg',
    'file:///covers/brak-3.jpg',
  ]);

  expect(cleared).toBe(3);
  const a = db.select().from(albums).where(eq(albums.id, mb)).get()!;
  expect(a.coverPath).toBeNull();
  expect(a.discImagePath).toBe('file:///covers/jest-1.jpg');
  expect(a.updatedAt).toBeNull(); // bez zmian po dodaniu
  expect(db.select().from(albums).where(eq(albums.id, manual)).get()!.coverPath).toBeNull();
  const names = db.select({ name: artists.name, imagePath: artists.imagePath }).from(artists).all();
  expect(names).toEqual(
    expect.arrayContaining([
      { name: 'A', imagePath: null },
      { name: 'B', imagePath: 'file:///covers/jest-2.jpg' },
    ]),
  );
});

test('clearMissingImages bez ścieżek nic nie zmienia', () => {
  expect(clearMissingImages(createTestDb(), [])).toBe(0);
});
