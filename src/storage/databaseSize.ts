import { sql } from 'drizzle-orm';

import type { ShelfDb } from '@/db/types';

/** Rozmiar pliku bazy w bajtach (liczba stron × rozmiar strony). */
export function databaseBytes(db: ShelfDb): number {
  const pages = db.get<{ page_count: number }>(sql`PRAGMA page_count`);
  const size = db.get<{ page_size: number }>(sql`PRAGMA page_size`);
  return (pages?.page_count ?? 0) * (size?.page_size ?? 0);
}
