import type { AlbumFormat, ShelfItem } from '@/shelf/types';

export type RandomFormat = 'ALL' | AlbumFormat;

/**
 * Losowa płyta w wybranym formacie albo `null`, gdy żadnej nie ma.
 * Gdy jest więcej niż jedna do wyboru, pomija `previousId`, żeby nie trafić dwa razy pod rząd w tę samą.
 */
export function pickRandom(
  items: ShelfItem[],
  format: RandomFormat,
  previousId: string | null = null,
  random: () => number = Math.random,
): ShelfItem | null {
  const inFormat = items.filter((i) => format === 'ALL' || i.format === format);
  const candidates = inFormat.length > 1 ? inFormat.filter((i) => i.id !== previousId) : inFormat;
  if (candidates.length === 0) return null;
  return candidates[Math.min(Math.floor(random() * candidates.length), candidates.length - 1)];
}
