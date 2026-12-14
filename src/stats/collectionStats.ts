import { gte } from 'drizzle-orm';

import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { foldText } from '@/shelf/filterShelf';

export interface NameCount {
  name: string;
  count: number;
}

export interface GenreStats {
  /** Najczęstsze gatunki; płyta z kilkoma gatunkami liczy się każdemu z nich. */
  top: NameCount[];
  /** Płyty bez gatunku (nie sprawdzano albo MusicBrainz nie zna). */
  noGenre: number;
}

export interface MonthCount {
  year: number;
  /** 0 = styczeń … 11 = grudzień (czas lokalny). */
  month: number;
  count: number;
}

const collator = new Intl.Collator('pl', { sensitivity: 'base' });
const MONTHS = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];

/** 0 → „sty”, 11 → „gru”. */
export function monthLabel(month: number): string {
  return MONTHS[month];
}

/**
 * Zlicza nazwy bez wielkości liter i diakrytyków (pierwsza napotkana pisownia zostaje nazwą);
 * malejąco, remis alfabetycznie.
 */
function countNames(names: Iterable<string>, limit: number): NameCount[] {
  const byKey = new Map<string, NameCount>();
  for (const raw of names) {
    const name = raw.trim();
    if (!name) continue;
    const key = foldText(name);
    const entry = byKey.get(key) ?? { name, count: 0 };
    entry.count++;
    byKey.set(key, entry);
  }
  return [...byKey.values()].sort((a, b) => b.count - a.count || collator.compare(a.name, b.name)).slice(0, limit);
}

function parseGenres(json: string | null): string[] {
  if (json == null) return [];
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.filter((g): g is string => typeof g === 'string') : [];
  } catch {
    return [];
  }
}

/** Najczęstsze gatunki i liczba płyt bez gatunku. */
export function genreStats(db: ShelfDb, limit = 8): GenreStats {
  const rows = db.select({ genres: albums.genres }).from(albums).all();
  let noGenre = 0;
  const names: string[] = [];
  for (const row of rows) {
    // Ten sam gatunek dwa razy na jednej płycie liczy się raz.
    const genres = [...new Map(parseGenres(row.genres).map((g) => [foldText(g.trim()), g])).values()];
    if (genres.every((g) => !g.trim())) noGenre++;
    names.push(...genres);
  }
  return { top: countNames(names, limit), noGenre };
}

/** Najczęstsze wytwórnie (pole „Wytwórnia” płyty); puste pomijane. */
export function topLabels(db: ShelfDb, limit = 5): NameCount[] {
  const rows = db.select({ label: albums.label }).from(albums).all();
  return countNames(
    rows.flatMap((r) => (r.label ? [r.label] : [])),
    limit,
  );
}

/** Płyty dodane w każdym z ostatnich `months` miesięcy (z bieżącym), od najstarszego; czas lokalny. */
export function monthlyGrowth(db: ShelfDb, now: number = Date.now(), months = 12): MonthCount[] {
  const today = new Date(now);
  const result: MonthCount[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    result.push({ year: d.getFullYear(), month: d.getMonth(), count: 0 });
  }
  const from = new Date(result[0].year, result[0].month, 1).getTime();
  const rows = db.select({ addedAt: albums.addedAt }).from(albums).where(gte(albums.addedAt, from)).all();
  for (const { addedAt } of rows) {
    const d = new Date(addedAt);
    const entry = result.find((m) => m.year === d.getFullYear() && m.month === d.getMonth());
    if (entry) entry.count++;
  }
  return result;
}
