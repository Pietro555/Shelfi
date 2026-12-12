import { sql } from 'drizzle-orm';

import { createTestDb } from '@/db/testing/testDb';

test('migracje tworzą wszystkie tabele półki', () => {
  const db = createTestDb();
  const rows = db.all<{ name: string }>(
    sql`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`,
  );
  const appTables = rows.map((r) => r.name).filter((n) => !n.startsWith('__') && !n.startsWith('sqlite_'));
  expect(appTables).toEqual(['album_artists', 'albums', 'artists', 'tracks']);
});

test('format albumu domyślnie CD', () => {
  const db = createTestDb();
  db.run(sql`INSERT INTO albums (id, source, title, added_at) VALUES ('a1', 'MANUAL', 'X', 0)`);
  expect(db.get<{ format: string }>(sql`SELECT format FROM albums WHERE id = 'a1'`)?.format).toBe('CD');
});
