import type { FlatList } from 'react-native';

/** To, czego indeks A–Z potrzebuje od listy półki (siatka, lista, artyści). */
export type ScrollableList = Pick<FlatList<unknown>, 'scrollToIndex'>;

/** Ref listy przekazywany przez ekran do komponentu listy. */
export type ScrollableListRef = { current: ScrollableList | null };

export interface RowLayout {
  index: number;
  offset: number;
  length: number;
}

/** Wysokość linii tekstu po skalowaniu czcionki w systemie (w górę, żeby tekst się mieścił). */
export function lineHeight(base: number, fontScale: number): number {
  return Math.ceil(base * fontScale);
}

/**
 * Pozycje wierszy o znanych wysokościach dla `getItemLayout`, od `start` (górny odstęp listy + nagłówek).
 * Wiersze półki mają stałe wysokości, więc indeks A–Z przewija dokładnie także do niewyrenderowanych płyt.
 */
export function rowLayouts(heights: number[], start: number): RowLayout[] {
  let offset = start;
  return heights.map((length, index) => {
    const row = { index, offset, length };
    offset += length;
    return row;
  });
}

/** `getItemLayout` z gotowych pozycji (indeks spoza listy – pusty wiersz, np. w trakcie zmiany danych). */
export function layoutAt(layouts: RowLayout[], index: number): RowLayout {
  return layouts[index] ?? { index, offset: 0, length: 0 };
}
