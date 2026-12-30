import { compareByYearTitle } from '@/artist/discography';

import { artistSortKey, foldText, type ShelfSort } from './filterShelf';
import type { ShelfArtist, ShelfItem } from './types';

export interface ArtistGroup {
  artist: string;
  /** Tekst do kolejności grup i indeksu A–Z. */
  sortKey: string;
  imagePath: string | null;
  items: ShelfItem[];
}

const collator = new Intl.Collator('pl', { sensitivity: 'base' });

/** Artyści płyty; pozycja bez rozdzielonych artystów ma jednego – cały opis. */
function artistsOf(item: ShelfItem): ShelfArtist[] {
  if (item.artists?.length) return item.artists;
  return [{ name: item.artistCredit, sortName: artistSortKey(item), imagePath: item.artistImagePath }];
}

/**
 * Grupuje płyty po artyście (bez wielkości liter i znaków diakrytycznych); płyta wspólna trafia do każdego ze swoich
 * artystów. Przy sortowaniu po artyście grupy idą alfabetycznie, a płyty w grupie po roku; inaczej zostaje
 * kolejność wejścia.
 */
export function groupByArtist(items: ShelfItem[], sort?: ShelfSort): ArtistGroup[] {
  const groups = new Map<string, ArtistGroup>();
  for (const item of items) {
    for (const { name, sortName, imagePath } of artistsOf(item)) {
      const key = foldText(name);
      const group = groups.get(key);
      if (!group) {
        groups.set(key, { artist: name, sortKey: sortName || name, imagePath, items: [item] });
        continue;
      }
      group.imagePath ??= imagePath;
      if (sortName && group.sortKey === group.artist) group.sortKey = sortName;
      // Ten sam artysta dwa razy na jednej płycie – płyta raz.
      if (group.items[group.items.length - 1] !== item) group.items.push(item);
    }
  }
  const result = [...groups.values()];
  if (sort === 'artist') {
    for (const group of result) group.items.sort(compareByYearTitle);
    result.sort((a, b) => collator.compare(a.sortKey, b.sortKey));
  }
  return result;
}
