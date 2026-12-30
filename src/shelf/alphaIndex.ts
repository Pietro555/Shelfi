import { artistSortKey, foldText, type ShelfSort, type ShelfView } from './filterShelf';
import type { ArtistGroup } from './groupByArtist';
import type { ShelfItem } from './types';

/** Litery paska indeksu: „#” (cyfry i inne znaki) i A–Z. Polskie litery liczą się bez ogonków. */
export const ALPHABET: readonly string[] = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

/** Litera indeksu dla tekstu: pierwszy znak bez ogonków albo „#”. */
export function indexLetter(text: string): string {
  const first = foldText(text.trim()).charAt(0).toUpperCase();
  return first >= 'A' && first <= 'Z' ? first : '#';
}

/**
 * Pierwsza pozycja listy dla każdej litery. Przy `columns` > 1 (siatka) – numer wiersza; tablica to numer
 * wiersza każdej pozycji (półka z grzbietami o różnej szerokości).
 * Lista musi być posortowana tym samym kluczem, z którego są teksty.
 */
export function letterTargets(keys: string[], columns: number | number[] = 1): Map<string, number> {
  const targets = new Map<string, number>();
  keys.forEach((key, i) => {
    const letter = indexLetter(key);
    if (!targets.has(letter)) targets.set(letter, typeof columns === 'number' ? Math.floor(i / columns) : columns[i]);
  });
  return targets;
}

/**
 * Teksty, po których działa indeks A–Z dla bieżącego widoku, albo `null`, gdy indeks jest ukryty
 * (sortowanie po roku lub dacie dodania; w widoku „Artyści” grupy idą po artyście tylko przy takim sortowaniu).
 */
export function alphaIndexKeys(
  view: ShelfView,
  sort: ShelfSort,
  visible: Pick<ShelfItem, 'title' | 'artistCredit' | 'artistSort'>[],
  groups: Pick<ArtistGroup, 'sortKey'>[],
): string[] | null {
  if (view === 'artists') return sort === 'artist' ? groups.map((g) => g.sortKey) : null;
  if (sort === 'artist') return visible.map(artistSortKey);
  if (sort === 'title') return visible.map((i) => i.title);
  return null;
}
