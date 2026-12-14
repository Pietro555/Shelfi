import { formatFromMedia } from '@/musicbrainz/mapRelease';
import type { ReleaseCandidate } from '@/musicbrainz/types';
import { fuzzyWordMatch, typoBudget } from '@/search/fuzzy';
import { foldText } from '@/shelf/filterShelf';

export type CandidateKind = 'CD' | 'VINYL' | 'OTHER';
/** Wybór nośnika w wyszukiwarce: wszystko, CD i winyle, tylko CD, tylko winyle albo inne. */
export type KindFilter = 'ALL' | 'CD_VINYL' | CandidateKind;

/** Nośniki objęte opcją filtra. */
export function kindsOf(filter: KindFilter): CandidateKind[] {
  if (filter === 'ALL') return ['CD', 'VINYL', 'OTHER'];
  if (filter === 'CD_VINYL') return ['CD', 'VINYL'];
  return [filter];
}

/** Nośnik wydania – ta sama reguła co przy zapisie na półkę (`formatFromMedia`). */
export function candidateKind(c: ReleaseCandidate): CandidateKind {
  return formatFromMedia(c.formats.map((format) => ({ format })));
}

export function filterByKind(results: ReleaseCandidate[], kind: KindFilter): ReleaseCandidate[] {
  if (kind === 'ALL') return results;
  const kinds = kindsOf(kind);
  return results.filter((c) => kinds.includes(candidateKind(c)));
}

function words(text: string): string[] {
  return foldText(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** Czy słowo zapytania pasuje do wyrazu z płyty; ostatnie słowo może być początkiem wyrazu (pisanie w toku). */
function matches(queryWord: string, word: string, isLast: boolean): boolean {
  return word === queryWord || (isLast && queryWord.length >= 2 && word.startsWith(queryWord));
}

function score(query: string[], c: ReleaseCandidate): number {
  const title = words(c.title);
  const artist = words(c.artistCredit);
  const all = [...title, ...artist];
  const found = (w: string, i: number, list: string[]) => list.some((x) => matches(w, x, i === query.length - 1));

  // Ile słów zapytania jest w tytule lub u artysty – najważniejsze. Słowo z literówką liczy się trochę mniej.
  const coverage =
    query.reduce((sum, w, i) => sum + (found(w, i, all) ? 1 : all.some((x) => fuzzyWordMatch(w, x)) ? 0.9 : 0), 0) /
    query.length;
  // Cały artysta wpisany w zapytaniu: „linkin park” to płyty zespołu, a nie składanki z jego nazwą w tytule.
  const byArtist = artist.length > 0 && artist.every((a) => query.includes(a));
  // Reszta zapytania po odjęciu słów artysty („ed sheeran play” → „play”) porównywana z tytułem.
  const rest = byArtist ? query.filter((w) => !artist.includes(w)) : query;
  const exact = rest.length > 0 && (rest.join(' ') === title.join(' ') || query.join(' ') === title.join(' '));
  // Jaka część tytułu jest w reszcie zapytania: „Play” wyżej niż „Play (Deluxe)”.
  const precision = title.length && rest.length ? title.filter((t) => rest.includes(t)).length / title.length : 0;
  const physical = candidateKind(c) !== 'OTHER';
  return coverage * 1000 + (exact ? 100 : 0) + (byArtist ? 50 : 0) + precision * 10 + (physical ? 5 : 0);
}

/**
 * Kolejność wyników wyszukiwania tekstowego według podobieństwa do zapytania (MusicBrainz przy wielu równych
 * wynikach podaje je w kolejności niezwiązanej z trafnością). Przy równym wyniku zostaje kolejność z MusicBrainz.
 */
export function rankCandidates(query: string, results: ReleaseCandidate[]): ReleaseCandidate[] {
  const q = words(query);
  if (q.length === 0) return results;
  return results
    .map((c, i) => ({ c, i, s: score(q, c) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map(({ c }) => c);
}

/**
 * Czy po zwykłym wyszukiwaniu warto zapytać jeszcze raz z tolerancją literówek: żaden wynik nie zawiera wszystkich
 * słów zapytania, a zapytanie ma słowo dość długie, by dopuścić literówkę.
 */
export function needsFuzzyRetry(query: string, results: ReleaseCandidate[]): boolean {
  const q = words(query);
  if (!q.some((w) => typoBudget(w) > 0)) return false;
  return !results.some((c) => {
    const all = [...words(c.title), ...words(c.artistCredit)];
    return q.every((w, i) => all.some((x) => matches(w, x, i === q.length - 1)));
  });
}
