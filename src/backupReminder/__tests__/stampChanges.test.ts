import { mergeArtists } from '@/artist/mergeArtists';
import { artists } from '@/db/schema';
import { createTestDb } from '@/db/testing/testDb';
import { addAlbum, listShelf } from '@/shelf/repository';
import { moveAlbums } from '@/shelf/shelfOrder';

import { collectionStamp } from '../plan';

function seed() {
  const db = createTestDb();
  for (const name of ['A', 'B', 'C']) {
    addAlbum(db, { source: 'MANUAL', title: name, artists: [{ artist: { name } }], tracks: [] }, 1000);
  }
  return db;
}

test('przestawienie płyt na półce liczy się jako zmiana do kopii', () => {
  const db = seed();
  const ids = listShelf(db).map((a) => a.id);
  moveAlbums(db, [ids[2]], ids[0], 5000);
  expect(collectionStamp(db).lastChange).toBe(5000);
});

test('połączenie artystów liczy się jako zmiana do kopii', () => {
  const db = seed();
  const [a, b] = db.select().from(artists).all();
  mergeArtists(db, [a], b.id);
  expect(collectionStamp(db).lastChange).toBeGreaterThan(1000);
});
