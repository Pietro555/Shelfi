import type { AlbumFormat } from '@/shelf/types';

/**
 * Nazwy nośników MusicBrainz, które zapis na półkę (`formatFromMedia`) uznaje za CD. Nazwy, których ta reguła
 * nie bierze za CD (np. „HQCD”, „CD+G”, „Blu-spec CD2”), celowo pominięte, żeby filtr w zapytaniu i na liście
 * dawały to samo. Zgodność pilnuje test.
 */
export const CD_FORMATS = [
  'CD',
  'CD-R',
  'Enhanced CD',
  'HDCD',
  '8cm CD',
  'Blu-spec CD',
  'SHM-CD',
  'Copy Control CD',
  'Data CD',
  'DTS CD',
  'Mixed Mode CD',
  'Minimax CD',
  'SACD',
  'Hybrid SACD',
  'Hybrid SACD (CD layer)',
  'Hybrid SACD (SACD layer)',
  'SHM-SACD',
] as const;

export const VINYL_FORMATS = ['Vinyl', '7" Vinyl', '10" Vinyl', '12" Vinyl', 'VinylDisc'] as const;

const LISTS = { CD: CD_FORMATS, VINYL: VINYL_FORMATS } as const;

const phrases = (names: readonly string[]) => names.map((n) => `"${n.replace(/"/g, '\\"')}"`).join(' OR ');

/**
 * Warunek Lucene ograniczający wyszukiwanie wydań do wybranych nośników albo `null`, gdy nic nie ogranicza.
 * Z „Inne” w wyborze nie da się wymienić nazw (to wszystko poza CD i winylem), więc warunek wyklucza
 * niewybrane nośniki. Same pojedyncze nazwy w polu `format` – lekkie dla serwera, w przeciwieństwie do AND
 * dla każdego słowa.
 */
export function formatClause(kinds: readonly AlbumFormat[]): string | null {
  const physical = (['CD', 'VINYL'] as const).filter((k) => kinds.includes(k));
  if (kinds.includes('OTHER')) {
    const excluded = (['CD', 'VINYL'] as const).filter((k) => !physical.includes(k)).flatMap((k) => LISTS[k]);
    return excluded.length > 0 ? `NOT format:(${phrases(excluded)})` : null;
  }
  return physical.length > 0 ? `format:(${phrases(physical.flatMap((k) => LISTS[k]))})` : null;
}
