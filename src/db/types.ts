import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/** Synchroniczna baza Drizzle: expo-sqlite w aplikacji, better-sqlite3 w testach. */
export type ShelfDb = BaseSQLiteDatabase<'sync', unknown, typeof schema>;
