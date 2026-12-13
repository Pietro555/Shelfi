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
  /** Najstarsze dodanie – od niego liczymy, gdy kopii jeszcze nie było. */
  firstChange: number;
  lastChange: number;
}

/** Stan kolekcji w chwili ostatniej kopii zapasowej. */
export interface BackupState {
  count: number;
  lastChange: number;
  at: number;
}

const INTERVAL_MS: Record<ReminderInterval, number> = { week: 7 * DAY_MS, month: 30 * DAY_MS };

export function collectionStamp(db: ShelfDb): CollectionStamp {
  const row = db.get<{ count: number; firstChange: number | null; lastChange: number | null }>(
    sql`SELECT count(*) AS count, min(added_at) AS firstChange, max(coalesce(updated_at, added_at)) AS lastChange
        FROM albums`,
  );
  return { count: row?.count ?? 0, firstChange: row?.firstChange ?? 0, lastChange: row?.lastChange ?? 0 };
}

const REMIND_HOUR = 18;
const HOUR_MS = 60 * 60 * 1000;

/** 18:00 (czas lokalny) w dniu podanej chwili. */
function eveningOf(ts: number): number {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), REMIND_HOUR).getTime();
}

/** Najbliższe 18:00 co najmniej godzinę od teraz – stałe przy kolejnych przeliczeniach tego samego dnia. */
function nextEvening(now: number): number {
  const today = eveningOf(now);
  if (today >= now + HOUR_MS) return today;
  const t = new Date(today);
  return new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1, REMIND_HOUR).getTime();
}

/**
 * Kiedy przypomnieć o kopii: tylko gdy włączone i kolekcja zmieniła się od ostatniej kopii (inna liczba płyt
 * albo nowsza zmiana). Termin = dzień kopii (albo pierwszej płyty, gdy kopii nie było) + okres, o 18:00.
 * Gdy termin minął – najbliższe 18:00 (przeliczenie przy każdym wyjściu z aplikacji go nie przesuwa).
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
  const due = eveningOf((backup?.at ?? stamp.firstChange) + INTERVAL_MS[settings.interval]);
  return new Date(due >= now + HOUR_MS ? due : nextEvening(now));
}
