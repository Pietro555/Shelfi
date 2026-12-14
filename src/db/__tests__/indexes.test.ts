import { sql } from 'drizzle-orm';

import { createTestDb } from '@/db/testing/testDb';

test('migracje tworzą indeksy kluczy obcych, kodu kreskowego i grupy wydań', () => {
  const db = createTestDb();
  const names = db
    .all<{ name: string }>(sql`SELECT name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%'`)
    .map((r) => r.name);
  expect(names).toEqual(
    expect.arrayContaining([
      'album_artists_artist_idx',
      'albums_barcode_idx',
      'albums_release_group_idx',
      'tracks_album_idx',
    ]),
  );
});
