import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';

import * as schema from '../schema';

export const MIGRATIONS_FOLDER = path.join(__dirname, '../../../drizzle');

export type TestDb = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

/** Stosuje migracje z folderu w tej samej kolejności co aplikacja (src/db/client.ts). */
export function applyTestMigrations(db: TestDb, migrationsFolder: string = MIGRATIONS_FOLDER): void {
  db.$client.pragma('foreign_keys = OFF');
  migrate(db, { migrationsFolder });
  db.$client.pragma('foreign_keys = ON');
  const violations = db.$client.pragma('foreign_key_check') as unknown[];
  if (violations.length > 0) {
    throw new Error(`Migracja zostawiła ${violations.length} naruszeń kluczy obcych`);
  }
}

/** Świeża baza w pamięci z zastosowanymi migracjami – tylko do testów (Node). */
export function createTestDb(): TestDb {
  const db = drizzle(new Database(':memory:'), { schema });
  applyTestMigrations(db);
  return db;
}
