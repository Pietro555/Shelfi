import type { Fetch } from '@/musicbrainz/client';
import { NetworkError, USER_AGENT } from '@/musicbrainz/client';
import { OfflineError } from '@/offline/offlineMode';

export interface ArtistBio {
  bio: string;
  bioLang: 'pl' | 'en';
  bioSourceUrl: string;
  /** Zdjęcie główne artykułu Wikipedii (Wikimedia Commons) albo null. */
  imageUrl: string | null;
}

interface Deps {
  /** Relacje URL artysty z MusicBrainz (`artist/<mbid>?inc=url-rels`), przez kolejkę klienta MB. */
  mbFetchJson: (artistMbid: string) => Promise<unknown>;
  fetch: Fetch;
  /** Limit czasu jednego zapytania (domyślnie 10 s) – na Androidzie fetch sam nie ma limitu. */
  timeoutMs?: number;
}

const LANGS = ['pl', 'en'] as const;

/**
 * Opis artysty: MusicBrainz → Wikidata → Wikipedia (najpierw pl, potem en).
 * Opis jest dodatkiem, więc każdy błąd (sieć, brak artykułu) kończy się `null`, a nie wyjątkiem.
 */
export async function fetchArtistBio(artistMbid: string, deps: Deps): Promise<ArtistBio | null> {
  try {
    return await fetchArtistBioOrThrow(artistMbid, deps);
  } catch {
    return null;
  }
}

/**
 * Jak `fetchArtistBio`, ale `null` znaczy tylko „nie ma opisu”; brak sieci i przeciążony serwer rzucają
 * `NetworkError`, żeby uzupełnianie w tle mogło spróbować później.
 */
export async function fetchArtistBioOrThrow(artistMbid: string, deps: Deps): Promise<ArtistBio | null> {
  const qid = wikidataId(await deps.mbFetchJson(artistMbid));
  if (!qid) {
    return null;
  }
  const entityJson = await getJson(deps, `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`);
  const sitelinks = (
    entityJson as {
      entities?: Record<string, { sitelinks?: Record<string, { title?: string }> }>;
    }
  )?.entities?.[qid]?.sitelinks;

  for (const lang of LANGS) {
    const title = sitelinks?.[`${lang}wiki`]?.title;
    if (!title) {
      continue;
    }
    const summary = (await getJson(
      deps,
      `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
    )) as {
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
      thumbnail?: { source?: string };
    } | null;
    if (summary?.extract) {
      return {
        bio: summary.extract,
        bioLang: lang,
        bioSourceUrl:
          summary.content_urls?.desktop?.page ?? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title)}`,
        imageUrl: summary.thumbnail?.source ?? null,
      };
    }
  }
  return null;
}

function wikidataId(artistJson: unknown): string | null {
  const relations =
    (
      artistJson as {
        relations?: { type?: string; url?: { resource?: string } }[];
      }
    )?.relations ?? [];
  const resource = relations.find((r) => r.type === 'wikidata')?.url?.resource;
  return /\/(Q\d+)$/.exec(resource ?? '')?.[1] ?? null;
}

async function getJson(deps: Deps, url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.timeoutMs ?? 10000);
  try {
    const response = await deps.fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (response.status >= 500 || response.status === 429) {
      throw new NetworkError(`${new URL(url).host}: HTTP ${response.status}`, response.status !== 500);
    }
    return response.ok ? await response.json() : null;
  } catch (e) {
    if (e instanceof NetworkError || e instanceof OfflineError) throw e;
    throw new NetworkError(`Brak połączenia z internetem${e instanceof Error && e.message ? ` (${e.message})` : ''}`);
  } finally {
    clearTimeout(timer);
  }
}
