import { APP_VERSION } from '@/appVersion';
import { normalizeBarcode } from '@/barcode/normalize';
import type { NewAlbum } from '@/shelf/types';

import { topGenres } from './genres';
import { mapCandidate, mapRelease } from './mapRelease';
import { streamingLinks } from './streamingLinks';
import type { MbGenre, MbRelease, ReleaseCandidate } from './types';

export type Fetch = typeof fetch;

/** Brak sieci, przekroczony czas albo błąd serwera (HTTP ≥ 500) – warto spróbować później. */
export class NetworkError extends Error {
  constructor(message = 'Brak połączenia z internetem') {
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

interface Options {
  fetch?: Fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export type MusicBrainzClient = ReturnType<typeof createMusicBrainzClient>;

export function createMusicBrainzClient(opts: Options = {}) {
  const doFetch = opts.fetch ?? fetch;
  const now = opts.now ?? Date.now;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  // Kolejka: każde zapytanie startuje ≥ MIN_INTERVAL_MS po poprzednim (limit MusicBrainz: 1/s).
  let queue: Promise<unknown> = Promise.resolve();
  let lastStart: number | null = null;

  /** Jedna próba, zawsze przez kolejkę (limit 1/s dotyczy też ponowień). */
  function attempt(url: string): Promise<unknown> {
    const run = async () => {
      if (lastStart !== null) {
        const wait = lastStart + MIN_INTERVAL_MS - now();
        if (wait > 0) {
          await sleep(wait);
        }
      }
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
        const reason = e instanceof Error && e.message ? ` (${e.message})` : '';
        throw new NetworkError(`Brak połączenia z internetem${reason}`);
      } finally {
        clearTimeout(timer);
      }
      if (response.status >= 500 || response.status === 429) {
        throw new NetworkError(`MusicBrainz jest chwilowo niedostępny (HTTP ${response.status})`);
      }
      if (!response.ok) {
        throw new Error(`MusicBrainz: HTTP ${response.status}`);
      }
      return response.json();
    };
    const result = queue.then(run, run);
    queue = result.catch(() => undefined);
    return result;
  }

  // Chwilowe błędy (zerwane połączenie keep-alive, 503/429 z limitu MusicBrainz) ponawiamy.
  async function getJson(path: string, params: Record<string, string>): Promise<unknown> {
    const url = `${BASE_URL}${path}?${new URLSearchParams({ ...params, fmt: 'json' }).toString()}`;
    const reasons: string[] = [];
    for (let i = 1; ; i++) {
      try {
        return await attempt(url);
      } catch (e) {
        if (!(e instanceof NetworkError)) {
          throw e;
        }
        reasons.push(e.message);
        if (i >= MAX_ATTEMPTS) {
          throw new NetworkError(attemptsSummary(reasons));
        }
        await sleep(RETRY_DELAY_MS * i);
      }
    }
  }

  return {
    async searchReleases(query: { text?: string; barcode?: string }): Promise<ReleaseCandidate[]> {
      const search = async (lucene: string, limit: number) => {
        const json = (await getJson('release', { query: lucene, limit: String(limit) })) as {
          releases?: MbRelease[];
        };
        return (json.releases ?? []).map(mapCandidate);
      };
      if (query.barcode !== undefined) {
        const candidates = normalizeBarcode(query.barcode);
        if (!candidates) {
          return [];
        }
        return search(candidates.map((c) => `barcode:${c}`).join(' OR '), 25);
      }
      // Małe litery: wpisane „AND”/„OR” to słowa, nie operatory Lucene.
      const terms = (query.text ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean).map(escapeLucene);
      if (terms.length === 0) {
        return [];
      }
      // Każde słowo w tytule albo u artysty: „Ed Sheeran Play” to płyty Eda Sheerana o tytule z „Play”.
      // Kolejność trafności ustala potem `rankCandidates`, dlatego pobieramy maksimum (100).
      const all = await search(terms.map((t) => `(release:${t} OR artist:${t})`).join(' AND '), 100);
      if (all.length > 0) {
        return all;
      }
      // Literówka albo słowo spoza tytułu i artysty: wystarczy dowolne ze słów.
      const joined = terms.join(' ');
      return search(`release:(${joined}) OR artist:(${joined})`, 100);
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

/** Powody wszystkich nieudanych prób (do diagnozy na telefonie); ten sam powód podany raz. */
function attemptsSummary(reasons: string[]): string {
  if (reasons.every((r) => r === reasons[0])) {
    return `${reasons.length} próby: ${reasons[0]}`;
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
