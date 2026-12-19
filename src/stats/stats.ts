import { eq } from 'drizzle-orm';

import { albumArtists, artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { foldText } from '@/shelf/filterShelf';
import type { ShelfItem } from '@/shelf/types';

export interface ShelfStats {
  total: number;
  cd: number;
  vinyl: number;
  /** Format „Inne” (cyfrowe, kasety…). */
  other: number;
  /** Dekady z płytami, rosnąco (1970 = lata 70.). */
  decades: { decade: number; count: number }[];
  noYear: number;
}

const collator = new Intl.Collator('pl', { sensitivity: 'base' });

/** 1970 → „lata 70.”, 2000 → „lata 2000.”, 2010 → „lata 2010.”. */
export function decadeLabel(decade: number): string {
  return decade >= 1910 && decade < 2000 ? `lata ${decade % 100}.` : `lata ${decade}.`;
}

/** Liczby płyt, formaty i dekady – z listy półki. */
export function computeStats(items: Pick<ShelfItem, 'year' | 'format'>[]): ShelfStats {
  const byDecade = new Map<number, number>();
  let noYear = 0;
  for (const i of items) {
    if (i.year == null) {
      noYear++;
    } else {
      const decade = Math.floor(i.year / 10) * 10;
      byDecade.set(decade, (byDecade.get(decade) ?? 0) + 1);
    }
  }
  return {
    total: items.length,
    cd: items.filter((i) => i.format === 'CD').length,
    vinyl: items.filter((i) => i.format === 'VINYL').length,
    other: items.filter((i) => i.format === 'OTHER').length,
    decades: [...byDecade].sort(([a], [b]) => a - b).map(([decade, count]) => ({ decade, count })),
    noYear,
  };
}

/**
 * Płyty na artystę. Artyści o tej samej nazwie (bez wielkości liter i diakrytyków, jak w widoku „Artyści”)
 * to jeden artysta – ręcznie dodane płyty tworzą osobne wiersze artystów bez mbid.
 */
function albumsPerArtist(db: ShelfDb): { name: string; count: number }[] {
  const rows = db
    .select({ albumId: albumArtists.albumId, name: artists.name })
    .from(albumArtists)
    .innerJoin(artists, eq(albumArtists.artistId, artists.id))
    .all();
  const byKey = new Map<string, { name: string; albums: Set<string> }>();
  for (const { albumId, name } of rows) {
    const key = foldText(name.trim());
    const entry = byKey.get(key) ?? { name, albums: new Set<string>() };
    entry.albums.add(albumId);
    byKey.set(key, entry);
  }
  return [...byKey.values()].map(({ name, albums }) => ({ name, count: albums.size }));
}

/** Najczęstsi artyści: płyta kilku wykonawców liczy się każdemu z nich; remis – alfabetycznie. */
export function topArtists(db: ShelfDb, limit = 5): { name: string; count: number }[] {
  return albumsPerArtist(db)
    .sort((a, b) => b.count - a.count || collator.compare(a.name, b.name))
    .slice(0, limit);
}

/** Liczba artystów, którzy mają na półce co najmniej jedną płytę. */
export function countArtists(db: ShelfDb): number {
  return albumsPerArtist(db).length;
}
