import { sql } from 'drizzle-orm';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { applyTestMigrations, createEmptyTestDb, createTestDb, MIGRATIONS_FOLDER } from '@/db/testing/testDb';

test('migracje tworzą wszystkie tabele półki', () => {
  const db = createTestDb();
  const rows = db.all<{ name: string }>(sql`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`);
  const appTables = rows.map((r) => r.name).filter((n) => !n.startsWith('__') && !n.startsWith('sqlite_'));
  expect(appTables).toEqual(['album_artists', 'albums', 'artists', 'tracks']);
});

test('format albumu domyślnie CD', () => {
  const db = createTestDb();
  db.run(sql`INSERT INTO albums (id, source, title, added_at) VALUES ('a1', 'MANUAL', 'X', 0)`);
  expect(db.get<{ format: string }>(sql`SELECT format FROM albums WHERE id = 'a1'`)?.format).toBe('CD');
});

test('istniejąca baza z danymi przechodzi na nowy schemat bez utraty albumów (kolumna image_path)', () => {
  const db = createEmptyTestDb();
  applyTestMigrations(db, migrationsUpTo(1));
  db.run(sql`INSERT INTO albums (id, source, title, added_at) VALUES ('a1', 'MANUAL', 'Stara płyta', 0)`);
  db.run(sql`INSERT INTO artists (id, name, updated_at) VALUES ('ar1', 'Artysta', 0)`);

  applyTestMigrations(db);

  expect(db.get<{ title: string }>(sql`SELECT title FROM albums WHERE id = 'a1'`)?.title).toBe('Stara płyta');
  expect(db.get<{ image_path: string | null }>(sql`SELECT image_path FROM artists WHERE id = 'ar1'`)).toEqual({
    image_path: null,
  });
});

/** Kopia folderu migracji z pierwszymi `count` wpisami dziennika (stan bazy sprzed nowszych migracji). */
function migrationsUpTo(count: number): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelfi-mig-'));
  fs.cpSync(MIGRATIONS_FOLDER, dir, { recursive: true });
  const journalPath = path.join(dir, 'meta/_journal.json');
  const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8'));
  journal.entries = journal.entries.slice(0, count);
  fs.writeFileSync(journalPath, JSON.stringify(journal));
  return dir;
}
