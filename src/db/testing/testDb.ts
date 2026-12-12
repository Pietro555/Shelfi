import type Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';

import * as schema from '../schema';

export const MIGRATIONS_FOLDER = path.join(__dirname, '../../../drizzle');

export type TestDb = BetterSQLite3Database<typeof schema> & {
  $client: Database.Database;
};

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
  const db = createEmptyTestDb();
  applyTestMigrations(db);
  return db;
}

/** Pusta baza w pamięci bez migracji (np. do testu migracji ze starszego schematu). */
export function createEmptyTestDb(): TestDb {
  return drizzle(new (loadBetterSqlite())(':memory:'), { schema });
}

/**
 * better-sqlite3 to opcjonalna zależność z natywnym modułem: gdy dla danej wersji Node nie ma
 * gotowej binarki (np. Node 26 na Windows), `npm ci` jej nie instaluje zamiast się wysypać.
 */
function loadBetterSqlite(): typeof Database {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- leniwe ładowanie opcjonalnego modułu natywnego
    return require('better-sqlite3');
  } catch (e) {
    throw new Error(
      'Testy bazy wymagają better-sqlite3, który nie zainstalował się dla tej wersji Node. ' +
        'Użyj Node 24 LTS (plik .nvmrc) i uruchom ponownie `npm ci`. Przyczyna: ' +
        (e instanceof Error ? e.message : String(e)),
    );
  }
}
