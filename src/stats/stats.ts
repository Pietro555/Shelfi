import { countDistinct, eq } from 'drizzle-orm';

import { albumArtists, artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import type { ShelfItem } from '@/shelf/types';

export interface ShelfStats {
  total: number;
  cd: number;
  vinyl: number;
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
export function computeStats(items: ShelfItem[]): ShelfStats {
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
    decades: [...byDecade].sort(([a], [b]) => a - b).map(([decade, count]) => ({ decade, count })),
    noYear,
  };
}

/** Najczęstsi artyści: płyta kilku wykonawców liczy się każdemu z nich; remis – alfabetycznie. */
export function topArtists(db: ShelfDb, limit = 5): { name: string; count: number }[] {
  const rows = db
    .select({ name: artists.name, count: countDistinct(albumArtists.albumId) })
    .from(albumArtists)
    .innerJoin(artists, eq(albumArtists.artistId, artists.id))
    .groupBy(artists.id)
    .all();
  return rows.sort((a, b) => b.count - a.count || collator.compare(a.name, b.name)).slice(0, limit);
}

/** Liczba artystów, którzy mają na półce co najmniej jedną płytę. */
export function countArtists(db: ShelfDb): number {
  return db.select({ n: countDistinct(albumArtists.artistId) }).from(albumArtists).get()?.n ?? 0;
}
