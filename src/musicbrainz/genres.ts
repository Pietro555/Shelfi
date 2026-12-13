import type { MbGenre } from './types';

export const MAX_GENRES = 3;

/** Najpopularniejsze gatunki (wg głosów, remis alfabetycznie), maks. `MAX_GENRES`. */
export function topGenres(genres: MbGenre[] | undefined): string[] {
  return (genres ?? [])
    .map((g) => ({ name: (g.name ?? '').trim(), count: g.count ?? 0 }))
    .filter((g) => g.name)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, MAX_GENRES)
    .map((g) => g.name);
}
