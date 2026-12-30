import { editDistance, typoBudget } from '@/search/fuzzy';

import { FORMAT_FILTER_LABEL } from './albumMeta';
import type { AlbumFormat, ShelfItem } from './types';

export type ShelfSort = 'artist' | 'title' | 'year' | 'added' | 'manual';

export type ShelfView = 'grid' | 'artists';

/** Dekada jako pierwszy rok (1990) albo `NONE` – płyty bez roku. */
export type ShelfDecade = number | 'NONE';

export interface ShelfFilter {
  query: string;
  format: 'ALL' | AlbumFormat;
  /** Gatunek (bez wielkości liter) albo `null` – wszystkie. */
  genre: string | null;
  decade: ShelfDecade | null;
  sort: ShelfSort;
  view: ShelfView;
  /** Tylko płyty z serduszkiem. */
  favoritesOnly: boolean;
}

export const DEFAULT_FILTER: ShelfFilter = {
  query: '',
  format: 'ALL',
  genre: null,
  decade: null,
  sort: 'artist',
  view: 'grid',
  favoritesOnly: false,
};

export const SORT_LABEL: Record<ShelfSort, string> = {
  artist: 'Artysta',
  title: 'Tytuł',
  year: 'Rok',
  added: 'Ostatnio dodane',
  manual: 'Moja kolejność',
};

/**
 * Pozycja wyniku: płyta i utwór, przez który pasuje do wyszukiwania (gdy nie pasuje tytułem ani artystą).
 * `similar`: pasuje tylko z tolerancją literówek (brak dokładnych wyników).
 */
export type ShelfHit = ShelfItem & { matchedTrack?: string; similar?: true };

const collator = new Intl.Collator('pl', { sensitivity: 'base' });

/** Tekst do porównań: małe litery, bez znaków diakrytycznych („Żółw” → „zolw”). */
export function foldText(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l');
}

/** Tekst, po którym płyta stoi w kolejności artystów i w indeksie A–Z. */
export function artistSortKey(item: Pick<ShelfItem, 'artistCredit' | 'artistSort'>): string {
  return item.artistSort ?? item.artistCredit;
}

const compareArtist = (a: ShelfItem, b: ShelfItem) => collator.compare(artistSortKey(a), artistSortKey(b));

const byYear = (a: ShelfItem, b: ShelfItem) => (a.year ?? Infinity) - (b.year ?? Infinity);

/** Artysta (nazwisko, bez „The”), rok, tytuł – domyślna kolejność półki. */
export function compareByArtist(a: ShelfItem, b: ShelfItem): number {
  return compareArtist(a, b) || byYear(a, b) || collator.compare(a.title, b.title);
}

/** „Moja kolejność”: płyty z ustalonym miejscem wg miejsca, pozostałe za nimi wg artysty. */
export function compareManual(a: ShelfItem, b: ShelfItem): number {
  const x = a.shelfOrder ?? null;
  const y = b.shelfOrder ?? null;
  if (x !== null && y !== null && x !== y) return x - y;
  if (x !== null && y === null) return -1;
  if (x === null && y !== null) return 1;
  return compareByArtist(a, b);
}

const COMPARATORS: Record<ShelfSort, (a: ShelfItem, b: ShelfItem) => number> = {
  artist: compareByArtist,
  title: (a, b) => collator.compare(a.title, b.title) || compareArtist(a, b),
  year: (a, b) => byYear(a, b) || compareByArtist(a, b),
  added: (a, b) => b.addedAt - a.addedAt,
  manual: compareManual,
};

export function decadeOf(year: number): number {
  return Math.floor(year / 10) * 10;
}

/** „lata 90.” dla XX wieku, „lata 2000” od 2000 (i przed 1900). */
export function decadeLabel(decade: number): string {
  return decade >= 1900 && decade < 2000 ? `lata ${String(decade % 100).padStart(2, '0')}.` : `lata ${decade}`;
}

/** Teksty do szukania liczone raz na pozycję półki (lista jest wczytywana od nowa, więc WeakMap się nie starzeje). */
interface Prepared {
  album: string;
  /** Wyrazy tytułu i artysty – do dopasowania z literówkami. */
  albumWords: string[];
  genres: string[];
  /** Utwory: `label` do pokazania („Kult – Arahja” na składance), reszta z wykonawcą i tytułem do porównań. */
  tracks: { label: string; folded: string; words: string[] }[];
}

const splitWords = (folded: string) => folded.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const prepared = new WeakMap<ShelfItem, Prepared>();

function prepare(item: ShelfItem): Prepared {
  let p = prepared.get(item);
  if (!p) {
    const album = foldText(`${item.title} ${item.artistCredit}`);
    p = {
      album,
      albumWords: splitWords(album),
      genres: (item.genres ?? []).map(foldText),
      tracks: (item.trackTitles ?? []).map((title, i) => {
        const artist = item.trackArtists?.[i];
        const label = artist ? `${artist} – ${title}` : title;
        const folded = foldText(label);
        return { label, folded, words: splitWords(folded) };
      }),
    };
    prepared.set(item, p);
  }
  return p;
}

/**
 * Przygotowuje teksty do szukania z góry (np. chwilę po wczytaniu półki), żeby pierwsza litera
 * w wyszukiwarce nie czekała na przetworzenie tytułów wszystkich utworów.
 */
export function warmUpSearch(items: ShelfItem[]): void {
  for (const item of items) prepare(item);
}

/** Dopasowanie do słów zapytania: `album` (tytuł/artysta), nazwa utworu albo `null`. */
function matchQuery(p: Prepared, words: string[]): 'album' | string | null {
  const rest = words.filter((w) => !p.album.includes(w));
  if (rest.length === 0) return 'album';
  const track = p.tracks.find((t) => rest.every((w) => t.folded.includes(w)));
  return track ? track.label : null;
}

interface FuzzyWord {
  w: string;
  budget: number;
  isLast: boolean;
  /** Wyniki porównań z wyrazami płyt w jednym wyszukiwaniu (te same wyrazy powtarzają się w wielu tytułach). */
  seen: Map<string, boolean>;
}

/**
 * Słowo zapytania pasuje z literówką do któregoś wyrazu; ostatnie słowo (pisanie w toku) także do początku wyrazu.
 */
function fuzzyIn(q: FuzzyWord, list: string[]): boolean {
  for (const x of list) {
    let hit = q.seen.get(x);
    if (hit === undefined) {
      hit = wordMatches(q, x);
      q.seen.set(x, hit);
    }
    if (hit) return true;
  }
  return false;
}

function wordMatches({ w, budget, isLast }: FuzzyWord, x: string): boolean {
  if (x.includes(w)) return true;
  if (budget === 0) return false;
  if (editDistance(w, x, budget) <= budget) return true;
  return isLast && x.length > w.length && editDistance(w, x.slice(0, w.length), budget) <= budget;
}

/** Jak `matchQuery`, ale z tolerancją literówek. */
function matchQueryFuzzy(p: Prepared, words: FuzzyWord[]): 'album' | string | null {
  const rest = words.filter((q) => !fuzzyIn(q, p.albumWords));
  if (rest.length === 0) return 'album';
  const track = p.tracks.find((t) => rest.every((q) => fuzzyIn(q, t.words)));
  return track ? track.label : null;
}

/**
 * Wyszukiwanie (każde słowo w tytule, u artysty lub w jednym utworze z jego wykonawcą), filtry ulubionych, formatu,
 * gatunku i dekady oraz sortowanie – offline, na liście z półki.
 */
export function filterShelf(items: ShelfItem[], f: ShelfFilter): ShelfHit[] {
  const words = foldText(f.query).split(/\s+/).filter(Boolean);
  const genre = f.genre === null ? null : foldText(f.genre);
  const hits: ShelfHit[] = [];
  const candidates: { item: ShelfItem; p: Prepared }[] = [];
  for (const item of items) {
    if (f.favoritesOnly && !item.favorite) continue;
    if (f.format !== 'ALL' && item.format !== f.format) continue;
    if (f.decade === 'NONE' && item.year != null) continue;
    if (typeof f.decade === 'number' && (item.year == null || decadeOf(item.year) !== f.decade)) continue;
    const p = prepare(item);
    if (genre !== null && !p.genres.includes(genre)) continue;
    if (words.length === 0) {
      hits.push(item);
      continue;
    }
    candidates.push({ item, p });
    const match = matchQuery(p, words);
    if (match === 'album') hits.push(item);
    else if (match !== null) hits.push({ ...item, matchedTrack: match });
  }
  // Brak dokładnych wyników: drugi przebieg z tolerancją literówek (tylko gdy jest słowo, które ją dopuszcza).
  const fuzzyWords = words.map((w, i) => ({
    w,
    budget: typoBudget(w),
    isLast: i === words.length - 1,
    seen: new Map<string, boolean>(),
  }));
  if (hits.length === 0 && fuzzyWords.some((q) => q.budget > 0)) {
    for (const { item, p } of candidates) {
      const match = matchQueryFuzzy(p, fuzzyWords);
      if (match === 'album') hits.push({ ...item, similar: true });
      else if (match !== null) hits.push({ ...item, matchedTrack: match, similar: true });
    }
  }
  return hits.sort(COMPARATORS[f.sort]);
}

/** Gatunki obecne na półce, od najczęstszego (przy remisie alfabetycznie); pisownia z pierwszej płyty. */
export function genreOptions(items: ShelfItem[]): string[] {
  const counts = new Map<string, { name: string; n: number }>();
  for (const item of items) {
    for (const g of item.genres ?? []) {
      const key = foldText(g);
      const entry = counts.get(key);
      if (entry) entry.n++;
      else counts.set(key, { name: g, n: 1 });
    }
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || collator.compare(a.name, b.name)).map((e) => e.name);
}

/** Dekady obecne na półce (rosnąco) i czy są płyty bez roku. */
export function decadeOptions(items: ShelfItem[]): { decades: number[]; hasNoYear: boolean } {
  const decades = new Set<number>();
  let hasNoYear = false;
  for (const item of items) {
    if (item.year == null) hasNoYear = true;
    else decades.add(decadeOf(item.year));
  }
  return { decades: [...decades].sort((a, b) => a - b), hasNoYear };
}

/** Liczba filtrów i ustawień panelu innych niż domyślne (bez wyszukiwania i widoku). */
export function activeFilterCount(f: ShelfFilter): number {
  return filterSummaryParts(f).length;
}

/** „Ulubione · Winyl · rock · lata 90.” – opis zwiniętego panelu filtrów; pusty, gdy wszystko domyślne. */
export function filterSummary(f: ShelfFilter): string {
  return filterSummaryParts(f).join(' · ');
}

function filterSummaryParts(f: ShelfFilter): string[] {
  const parts: string[] = [];
  if (f.favoritesOnly) parts.push('Ulubione');
  if (f.format !== 'ALL') parts.push(FORMAT_FILTER_LABEL[f.format]);
  if (f.genre !== null) parts.push(f.genre);
  if (f.decade === 'NONE') parts.push('Bez roku');
  else if (f.decade !== null) parts.push(decadeLabel(f.decade));
  if (f.sort !== DEFAULT_FILTER.sort) parts.push(SORT_LABEL[f.sort]);
  return parts;
}
