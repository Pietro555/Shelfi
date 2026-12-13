import { sql } from 'drizzle-orm';

import type { ShelfDb } from '@/db/types';

export const DAY_MS = 24 * 60 * 60 * 1000;

export type ReminderInterval = 'week' | 'month';

export interface ReminderSettings {
  enabled: boolean;
  interval: ReminderInterval;
}

/** Stan kolekcji: liczba płyt i czas ostatniej zmiany (dodanie albo edycja). */
export interface CollectionStamp {
  count: number;
  lastChange: number;
}

/** Stan kolekcji w chwili ostatniej kopii zapasowej. */
export interface BackupState extends CollectionStamp {
  at: number;
}

const INTERVAL_MS: Record<ReminderInterval, number> = { week: 7 * DAY_MS, month: 30 * DAY_MS };

export function collectionStamp(db: ShelfDb): CollectionStamp {
  const row = db.get<{ count: number; lastChange: number | null }>(
    sql`SELECT count(*) AS count, max(coalesce(updated_at, added_at)) AS lastChange FROM albums`,
  );
  return { count: row?.count ?? 0, lastChange: row?.lastChange ?? 0 };
}

/**
 * Kiedy przypomnieć o kopii: tylko gdy włączone i kolekcja zmieniła się od ostatniej kopii (inna liczba płyt
 * albo nowsza zmiana). Termin = kopia (albo ostatnia zmiana, gdy kopii nie było) + okres; gdy minął – za dobę.
 */
export function planReminder(
  settings: ReminderSettings,
  backup: BackupState | null,
  stamp: CollectionStamp,
  now: number,
): Date | null {
  if (!settings.enabled || stamp.count === 0) return null;
  const changed = !backup || backup.count !== stamp.count || stamp.lastChange > backup.lastChange;
  if (!changed) return null;
  const due = (backup?.at ?? stamp.lastChange) + INTERVAL_MS[settings.interval];
  return new Date(due > now ? due : now + DAY_MS);
}
