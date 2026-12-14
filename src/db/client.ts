import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { addDatabaseChangeListener, openDatabaseAsync, openDatabaseSync } from 'expo-sqlite';

import migrations from '../../drizzle/migrations';
import { startChangeTracking } from './changes';
import * as schema from './schema';
import type { ShelfDb } from './types';

const DB_NAME = 'shelfi.db';

/**
 * Otwiera lokalną bazę i uruchamia migracje.
 *
 * Najpierw `openDatabaseAsync`, bo na web synchroniczne API działa dopiero po załadowaniu
 * workera wa-sqlite; na Androidzie to zwykłe otwarcie pliku. Dalej aplikacja używa API
 * synchronicznego (Drizzle w trybie 'sync', jak better-sqlite3 w testach).
 */
export async function openShelfDb(): Promise<ShelfDb> {
  await openDatabaseAsync(DB_NAME);
  const sqlite = openDatabaseSync(DB_NAME, { enableChangeListener: true });
  const db = drizzle(sqlite, { schema });

  // Migrator Drizzle owija migracje w transakcję, a wewnątrz transakcji SQLite ignoruje
  // `PRAGMA foreign_keys=OFF`. Gdyby klucze obce były włączone, migracja przebudowująca
  // tabelę (DROP + RENAME) skasowałaby kaskadowo utwory i powiązania – utrata kolekcji.
  // Ta sama kolejność jest w src/db/testing/testDb.ts i jest tam przetestowana.
  sqlite.execSync('PRAGMA foreign_keys = OFF;');
  await migrate(db, migrations);
  sqlite.execSync('PRAGMA foreign_keys = ON;');
  const violations = sqlite.getAllSync('PRAGMA foreign_key_check;');
  if (violations.length > 0) {
    throw new Error(`Migracja zostawiła ${violations.length} naruszeń kluczy obcych`);
  }
  startChangeTracking(addDatabaseChangeListener);
  return db;
}
