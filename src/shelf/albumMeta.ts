import type { AlbumFormat, ShelfItem } from './types';

export const FORMAT_LABEL: Record<AlbumFormat, string> = { CD: 'CD', VINYL: 'Winyl', OTHER: 'Inne' };

/** Etykiety formatów w filtrach (liczba mnoga). Nowy format = nowy wpis tutaj i w `FORMAT_LABEL`. */
export const FORMAT_FILTER_LABEL: Record<AlbumFormat, string> = { CD: 'CD', VINYL: 'Winyle', OTHER: 'Inne' };

/** Wszystkie formaty w stałej kolejności (chipy filtrów). */
export const ALBUM_FORMATS = Object.keys(FORMAT_LABEL) as AlbumFormat[];

/** „Artysta · 1979”, a bez roku sam artysta. */
export function artistYear(item: Pick<ShelfItem, 'artistCredit' | 'year'>): string {
  return item.year == null ? item.artistCredit : `${item.artistCredit} · ${item.year}`;
}

/** „Artysta · 1979 · Winyl” – linia pod tytułem w widoku kompaktowym. */
export function albumMetaLine(item: Pick<ShelfItem, 'artistCredit' | 'year' | 'format'>): string {
  return `${artistYear(item)} · ${FORMAT_LABEL[item.format]}`;
}
