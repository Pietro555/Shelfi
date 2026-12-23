import { APP_VERSION } from '@/appVersion';
import { normalizeBarcode } from '@/barcode/normalize';
import { OfflineError, onlineFetch } from '@/offline/offlineMode';
import { typoBudget } from '@/search/fuzzy';
import { foldText } from '@/shelf/filterShelf';
import type { AlbumFormat, NewAlbum } from '@/shelf/types';

import { formatClause } from './formatQuery';
import { topGenres } from './genres';
import { mapCandidate, mapRelease } from './mapRelease';
import { streamingLinks } from './streamingLinks';
import type { MbGenre, MbRelease, ReleaseCandidate } from './types';

export type Fetch = typeof fetch;

/** Brak sieci, przekroczony czas albo błąd serwera (HTTP ≥ 500) – warto spróbować później. */
export class NetworkError extends Error {
  constructor(
    message = 'Brak połączenia z internetem',
    /** Serwer przeciążony (503/429) – ponawiamy dłużej i rzadziej. */
    readonly busy = false,
    /** Ile czekać według nagłówka Retry-After (ms). */
    readonly retryAfterMs: number | null = null,
  ) {
    super(message);
    this.name = 'NetworkError';
  }
}

const BASE_URL = 'https://musicbrainz.org/ws/2/';
export const USER_AGENT = `Shelfi/${APP_VERSION} ( https://github.com/Pietro555/Shelfi )`;
const MIN_INTERVAL_MS = 1100;
const TIMEOUT_MS = 15000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 1000;
/** Przeciążenie MusicBrainz („server is busy”, HTTP 503) zwykle mija po kilku-kilkunastu sekundach. */
const MAX_BUSY_ATTEMPTS = 5;
const BUSY_DELAY_MS = 2000;
const MAX_BUSY_DELAY_MS = 10000;

type Priority = 'normal' | 'background';

type GetJson = (path: string, params: Record<string, string>, lighter?: Record<string, string>) => Promise<unknown>;

interface Options {
  fetch?: Fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export type MusicBrainzClient = ReturnType<typeof createMusicBrainzClient>;

export interface SearchQuery {
  text?: string;
  barcode?: string;
  /** Tolerancja literówek w wyszukiwaniu tekstowym. */
  fuzzy?: boolean;
  /** Dozwolone nośniki w wyszukiwaniu tekstowym (kod kreskowy wskazuje konkretne wydanie, więc go to nie dotyczy). */
  formats?: AlbumFormat[];
}

export interface SearchPage {
  results: ReleaseCandidate[];
  total: number;
}

export function createMusicBrainzClient(opts: Options = {}) {
  const doFetch = opts.fetch ?? onlineFetch;
  const now = opts.now ?? Date.now;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  // Kolejka: każde zapytanie startuje ≥ MIN_INTERVAL_MS po poprzednim (limit MusicBrainz: 1/s). Zapytania w tle
  // (uzupełnianie danych) ruszają dopiero, gdy nie czeka żadne zwykłe (wyszukanie kodu, dodawanie płyty).
  const waiting: Record<Priority, (() => Promise<void>)[]> = { normal: [], background: [] };
  let draining = false;
  let lastStart: number | null = null;
  // Po 503/429 przerwa dotyczy całej kolejki, nie tylko ponawianego zapytania: limit MusicBrainz liczy wszystkie
  // zapytania z telefonu, a inne czekające (np. kolejne kody ze skanowania seryjnego) przedłużałyby przeciążenie.
  // Każde kolejne 503 pod rząd (z dowolnego zapytania) wydłuża przerwę; udana odpowiedź ją zeruje.
  let pausedUntil = 0;
  let busyStreak = 0;

  /** Wysyła czekające zapytania po jednym. Wybór następnego dopiero po przerwie, żeby nowe zwykłe wyprzedziło tło. */
  async function drain(): Promise<void> {
    if (draining) return;
    draining = true;
    while (waiting.normal.length > 0 || waiting.background.length > 0) {
      const earliest = Math.max(lastStart === null ? 0 : lastStart + MIN_INTERVAL_MS, pausedUntil);
      const wait = earliest - now();
      if (wait > 0) {
        await sleep(wait);
      }
      const send = waiting.normal.shift() ?? waiting.background.shift();
      await send?.();
    }
    draining = false;
  }

  /** Jedna próba, zawsze przez kolejkę (limit 1/s dotyczy też ponowień). */
  function attempt(url: string, priority: Priority): Promise<unknown> {
    const run = async () => {
      lastStart = now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      let response: Response;
      try {
        response = await doFetch(url, {
          headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
          signal: controller.signal,
        });
      } catch (e) {
        // Tryb offline to nie chwilowy błąd sieci – bez ponawiania.
        if (e instanceof OfflineError) throw e;
        const reason = e instanceof Error && e.message ? ` (${e.message})` : '';
        throw new NetworkError(`Brak połączenia z internetem${reason}`);
      } finally {
        clearTimeout(timer);
      }
      if (response.status >= 500 || response.status === 429) {
        const busy = response.status === 503 || response.status === 429;
        const retryAfter = retryAfterMs(response.headers.get('Retry-After'));
        if (busy) {
          busyStreak += 1;
          const pause = Math.min(retryAfter ?? BUSY_DELAY_MS * busyStreak, MAX_BUSY_DELAY_MS);
          pausedUntil = Math.max(pausedUntil, now() + pause);
        }
        throw new NetworkError(
          busy
            ? `MusicBrainz jest przeciążony (HTTP ${response.status})`
            : `MusicBrainz jest chwilowo niedostępny (HTTP ${response.status})`,
          busy,
          retryAfter,
        );
      }
      busyStreak = 0;
      if (!response.ok) {
        throw new Error(`MusicBrainz: HTTP ${response.status}`);
      }
      return response.json();
    };
    return new Promise((resolve, reject) => {
      waiting[priority].push(() => run().then(resolve, reject));
      void drain();
    });
  }

  // Chwilowe błędy ponawiamy: zerwane połączenie krótko (3 próby), przeciążenie serwera dłużej (5 prób; na przerwę
  // czeka kolejka, patrz `pausedUntil`). Od drugiej próby po przeciążeniu idą lżejsze parametry (`lighter`).
  async function request(
    priority: Priority,
    path: string,
    params: Record<string, string>,
    lighter?: Record<string, string>,
  ): Promise<unknown> {
    const toUrl = (p: Record<string, string>) =>
      `${BASE_URL}${path}?${new URLSearchParams({ ...p, fmt: 'json' }).toString()}`;
    let url = toUrl(params);
    const reasons: string[] = [];
    for (let i = 1; ; i++) {
      try {
        return await attempt(url, priority);
      } catch (e) {
        if (!(e instanceof NetworkError)) {
          throw e;
        }
        reasons.push(e.message);
        if (i >= (e.busy ? MAX_BUSY_ATTEMPTS : MAX_ATTEMPTS)) {
          throw new NetworkError(attemptsSummary(reasons), e.busy);
        }
        if (e.busy) {
          if (lighter) url = toUrl({ ...params, ...lighter });
        } else {
          await sleep(RETRY_DELAY_MS * i);
        }
      }
    }
  }

  const normal = createApi((...args) => request('normal', ...args));
  /** `background`: te same zapytania dla uzupełniania w tle – ustępują zwykłym, limit i przerwy są wspólne. */
  return { ...normal, background: createApi((...args) => request('background', ...args)) };
}

function createApi(getJson: GetJson) {
  return {
    async searchReleases(query: SearchQuery): Promise<ReleaseCandidate[]> {
      return (await this.searchReleasesPage(query)).results;
    },

    /**
     * Wyniki i liczba wszystkich pasujących wydań w MusicBrainz (`total` > długości = lista ucięta limitem).
     * `fuzzy`: słowa od 4 znaków z tolerancją literówek (`~1`/`~2`) – tylko jako drugie zapytanie, bo jest cięższe.
     */
    async searchReleasesPage(query: SearchQuery): Promise<SearchPage> {
      let lucene: string;
      let limit: number;
      if (query.barcode !== undefined) {
        const candidates = normalizeBarcode(query.barcode);
        if (!candidates) {
          return { results: [], total: 0 };
        }
        lucene = candidates.map((c) => `barcode:${c}`).join(' OR ');
        limit = 25;
      } else {
        // Małe litery: wpisane „AND”/„OR” to słowa, nie operatory Lucene.
        const terms = (query.text ?? '')
          .trim()
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean)
          .map((word) => {
            const budget = query.fuzzy ? typoBudget(foldText(word)) : 0;
            return budget > 0 ? `${escapeLucene(word)}~${budget}` : escapeLucene(word);
          })
          .join(' ');
        if (!terms) {
          return { results: [], total: 0 };
        }
        // Dowolne ze słów w tytule albo u artysty (zapytanie z AND dla każdego słowa przeciążało MusicBrainz).
        // Kolejność trafności ustala potem `rankCandidates`, dlatego bierzemy więcej wyników niż przy kodzie.
        // Trafienie w artystę liczy się podwójnie (sam mnożnik, zapytanie nie jest cięższe): przy „linkin park”
        // MusicBrainz podaje wtedy płyty zespołu, a nie głównie składanki z jego nazwą w tytule.
        lucene = `release:(${terms}) OR artist:(${terms})^2`;
        const clause = query.formats ? formatClause(query.formats) : null;
        if (clause) lucene = `(${lucene}) AND ${clause}`;
        limit = 50;
      }
      const json = (await getJson('release', { query: lucene, limit: String(limit) }, { limit: '25' })) as {
        releases?: MbRelease[];
        count?: number;
      };
      const results = (json.releases ?? []).map(mapCandidate);
      return { results, total: Math.max(json.count ?? 0, results.length) };
    },

    async getRelease(mbid: string): Promise<NewAlbum> {
      const json = await getJson(`release/${encodeURIComponent(mbid)}`, {
        inc: 'recordings artist-credits labels release-groups media genres url-rels', // spacja = „+” w URL
      });
      return mapRelease(json);
    },

    /** Tylko gatunki, linki do odsłuchu i grupa wydań (do uzupełniania płyt z półki). */
    async getReleaseDetails(mbid: string) {
      const release = (await getJson(`release/${encodeURIComponent(mbid)}`, {
        inc: 'genres url-rels release-groups',
      })) as MbRelease;
      return {
        genres: topGenres(release.genres),
        ...streamingLinks(release.relations),
        releaseGroupMbid: release['release-group']?.id ?? null,
      };
    },

    /**
     * Linki do odsłuchu z wszystkich wydań grupy. Linki Spotify/YouTube są zwykle przy wydaniu cyfrowym,
     * a nie przy CD czy winylu, więc samo wydanie z półki często ich nie ma.
     */
    async getReleaseGroupLinks(releaseGroupMbid: string) {
      const json = (await getJson('release', {
        'release-group': releaseGroupMbid,
        inc: 'url-rels',
        limit: '100',
      })) as { releases?: MbRelease[] };
      return streamingLinks((json.releases ?? []).flatMap((r) => r.relations ?? []));
    },

    /** Wydania jednej grupy (albumu) do wyboru przy dodawaniu z ekranu artysty; CD na górze. */
    async browseGroupReleases(releaseGroupMbid: string): Promise<ReleaseCandidate[]> {
      const json = (await getJson('release', {
        'release-group': releaseGroupMbid,
        inc: 'labels media artist-credits',
        limit: '100',
      })) as { releases?: MbRelease[] };
      const candidates = (json.releases ?? []).map((r) => ({ ...mapCandidate(r), releaseGroupMbid }));
      return sortCandidates(candidates.sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity)));
    },

    /** Gatunki grupy wydań (zwykle pełniejsze niż gatunki pojedynczego wydania). */
    async getReleaseGroupGenres(mbid: string): Promise<MbGenre[]> {
      const json = (await getJson(`release-group/${encodeURIComponent(mbid)}`, { inc: 'genres' })) as {
        genres?: MbGenre[];
      };
      return json.genres ?? [];
    },

    getArtistUrlRels(mbid: string): Promise<unknown> {
      return getJson(`artist/${encodeURIComponent(mbid)}`, { inc: 'url-rels' });
    },

    /** Strona (100) albumów i EP-ek artysty – surowy JSON, mapowanie w `@/artist/discography`. */
    browseReleaseGroups(artistMbid: string, offset: number): Promise<unknown> {
      return getJson('release-group', { artist: artistMbid, type: 'album|ep', limit: '100', offset: String(offset) });
    },
  };
}

/** Nagłówek Retry-After w sekundach → ms (data HTTP i błędne wartości pomijamy). */
function retryAfterMs(header: string | null): number | null {
  const seconds = Number(header);
  return header && Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : null;
}

/** Powody wszystkich nieudanych prób (do diagnozy na telefonie); ten sam powód podany raz. */
function attemptsSummary(reasons: string[]): string {
  if (reasons.every((r) => r === reasons[0])) {
    const n = reasons.length;
    return `${n} ${n >= 2 && n <= 4 ? 'próby' : 'prób'}: ${reasons[0]}`;
  }
  return reasons.map((r, i) => `próba ${i + 1}: ${r}`).join('; ');
}

const LUCENE_SPECIAL = /[+\-&|!(){}[\]^"~*?:\\/]/g;

function escapeLucene(term: string): string {
  return term.replace(LUCENE_SPECIAL, (ch) => `\\${ch}`);
}

/** CD na górze, w obrębie grupy kolejność trafności z MusicBrainz. */
export function sortCandidates(candidates: ReleaseCandidate[]): ReleaseCandidate[] {
  const isCd = (c: ReleaseCandidate) => c.formats.some((f) => /\bCD\b/i.test(f));
  return candidates
    .map((c, i) => ({ c, i }))
    .sort((a, b) => Number(isCd(b.c)) - Number(isCd(a.c)) || a.i - b.i)
    .map(({ c }) => c);
}
