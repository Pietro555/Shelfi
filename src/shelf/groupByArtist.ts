import { foldText } from './filterShelf';
import type { ShelfItem } from './types';

export interface ArtistGroup {
  artist: string;
  items: ShelfItem[];
}

/** Grupuje płyty po artyście (bez wielkości liter i znaków diakrytycznych), zachowując kolejność wejścia. */
export function groupByArtist(items: ShelfItem[]): ArtistGroup[] {
  const groups = new Map<string, ArtistGroup>();
  for (const item of items) {
    const key = foldText(item.artistCredit);
    const group = groups.get(key);
    if (group) {
      group.items.push(item);
    } else {
      groups.set(key, { artist: item.artistCredit, items: [item] });
    }
  }
  return [...groups.values()];
}
