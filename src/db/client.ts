import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseAsync, openDatabaseSync } from 'expo-sqlite';

import migrations from '../../drizzle/migrations';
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
  sqlite.execSync('PRAGMA foreign_keys = ON;');
  const db = drizzle(sqlite, { schema });
  await migrate(db, migrations);
  return db;
}
