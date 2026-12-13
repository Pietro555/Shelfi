import { MAX_GENRES } from '@/musicbrainz/genres';

/** Gatunki wpisane ręcznie („rock, pop”): przycięte, bez pustych i powtórzeń, maks. 3. */
export function parseGenres(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(',')) {
    const name = raw.trim();
    const key = name.toLocaleLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out.slice(0, MAX_GENRES);
}

export function formatGenres(genres: string[]): string {
  return genres.join(', ');
}
