import type { AlbumFormat, ShelfItem } from './types';

export type ShelfSort = 'artist' | 'title' | 'year' | 'added';

export type ShelfView = 'grid' | 'artists';

export interface ShelfFilter {
  query: string;
  format: 'ALL' | AlbumFormat;
  sort: ShelfSort;
  view: ShelfView;
}

const collator = new Intl.Collator('pl', { sensitivity: 'base' });

/** Tekst do porównań: małe litery, bez znaków diakrytycznych („Żółw” → „zolw”). */
export function foldText(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l');
}

const byYear = (a: ShelfItem, b: ShelfItem) => (a.year ?? Infinity) - (b.year ?? Infinity);

/** Artysta, rok, tytuł – domyślna kolejność półki. */
export function compareByArtist(a: ShelfItem, b: ShelfItem): number {
  return collator.compare(a.artistCredit, b.artistCredit) || byYear(a, b) || collator.compare(a.title, b.title);
}

const COMPARATORS: Record<ShelfSort, (a: ShelfItem, b: ShelfItem) => number> = {
  artist: compareByArtist,
  title: (a, b) => collator.compare(a.title, b.title) || collator.compare(a.artistCredit, b.artistCredit),
  year: (a, b) => byYear(a, b) || compareByArtist(a, b),
  added: (a, b) => b.addedAt - a.addedAt,
};

/** Wyszukiwanie (każde słowo w tytule lub u artysty), filtr formatu i sortowanie – offline, na liście z półki. */
export function filterShelf(items: ShelfItem[], f: ShelfFilter): ShelfItem[] {
  const words = foldText(f.query).split(/\s+/).filter(Boolean);
  return items
    .filter((i) => f.format === 'ALL' || i.format === f.format)
    .filter((i) => {
      const haystack = foldText(`${i.title} ${i.artistCredit}`);
      return words.every((w) => haystack.includes(w));
    })
    .sort(COMPARATORS[f.sort]);
}
