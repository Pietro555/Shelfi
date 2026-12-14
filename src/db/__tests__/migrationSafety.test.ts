import { sql } from 'drizzle-orm';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { addAlbum } from '@/shelf/repository';

import { applyTestMigrations, createTestDb, MIGRATIONS_FOLDER } from '../testing/testDb';

/**
 * Kopia migracji z dodatkową migracją w stylu drizzle-kit „przebuduj tabelę”
 * (PRAGMA foreign_keys=OFF; nowa tabela; kopia danych; DROP starej; RENAME).
 */
function migrationsWithRecreate(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelfi-mig-'));
  fs.cpSync(MIGRATIONS_FOLDER, dir, { recursive: true });
  const tag = '9999_recreate_albums';
  fs.writeFileSync(
    path.join(dir, `${tag}.sql`),
    [
      'PRAGMA foreign_keys=OFF;',
      'CREATE TABLE `__new_albums` (`id` text PRIMARY KEY NOT NULL, `mbid` text, `release_group_mbid` text, ' +
        '`source` text NOT NULL, `title` text NOT NULL, `year` integer, `label` text, `barcode` text, ' +
        "`format` text DEFAULT 'CD' NOT NULL, `cover_path` text, `added_at` integer NOT NULL, `notes` text, " +
        '`disc_image_path` text, `disc_color` text, `genres` text, `spotify_url` text, `youtube_url` text, ' +
        '`updated_at` integer, `speed` integer, `speed_guessed` integer DEFAULT false NOT NULL, ' +
        '`favorite` integer DEFAULT false NOT NULL, `catalog_number` text, `country` text, ' +
        '`shelf_order` integer, `spine_color` text);',
      'INSERT INTO `__new_albums` SELECT * FROM `albums`;',
      'DROP TABLE `albums`;',
      'ALTER TABLE `__new_albums` RENAME TO `albums`;',
      'CREATE UNIQUE INDEX `albums_mbid_unique` ON `albums` (`mbid`);',
      'PRAGMA foreign_keys=ON;',
    ].join('\n--> statement-breakpoint\n'),
  );
  const journalPath = path.join(dir, 'meta/_journal.json');
  const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8'));
  journal.entries.push({
    idx: journal.entries.length,
    version: '6',
    when: Date.now(),
    tag,
    breakpoints: true,
  });
  fs.writeFileSync(journalPath, JSON.stringify(journal));
  return dir;
}

test('migracja przebudowująca tabelę albumów nie kasuje utworów ani powiązań', () => {
  const db = createTestDb();
  const id = addAlbum(db, {
    source: 'MANUAL',
    title: 'X',
    artists: [{ artist: { name: 'A' } }],
    tracks: [{ position: 1, title: 'T1' }],
  });

  applyTestMigrations(db, migrationsWithRecreate());

  expect(db.get<{ n: number }>(sql`SELECT count(*) AS n FROM tracks WHERE album_id = ${id}`)!.n).toBe(1);
  expect(db.get<{ n: number }>(sql`SELECT count(*) AS n FROM album_artists WHERE album_id = ${id}`)!.n).toBe(1);
});
