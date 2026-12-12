import type { Fetch } from '@/musicbrainz/client';
import { USER_AGENT } from '@/musicbrainz/client';

export interface ArtistBio {
  bio: string;
  bioLang: 'pl' | 'en';
  bioSourceUrl: string;
}

interface Deps {
  /** Relacje URL artysty z MusicBrainz (`artist/<mbid>?inc=url-rels`), przez kolejkę klienta MB. */
  mbFetchJson: (artistMbid: string) => Promise<unknown>;
  fetch: Fetch;
}

const LANGS = ['pl', 'en'] as const;

/**
 * Opis artysty: MusicBrainz → Wikidata → Wikipedia (najpierw pl, potem en).
 * Opis jest dodatkiem, więc każdy błąd (sieć, brak artykułu) kończy się `null`, a nie wyjątkiem.
 */
export async function fetchArtistBio(artistMbid: string, deps: Deps): Promise<ArtistBio | null> {
  try {
    const qid = wikidataId(await deps.mbFetchJson(artistMbid));
    if (!qid) {
      return null;
    }
    const entityJson = await getJson(deps.fetch, `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`);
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
        deps.fetch,
        `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      )) as {
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      } | null;
      if (summary?.extract) {
        return {
          bio: summary.extract,
          bioLang: lang,
          bioSourceUrl:
            summary.content_urls?.desktop?.page ?? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title)}`,
        };
      }
    }
    return null;
  } catch {
    return null;
  }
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

async function getJson(fetch: Fetch, url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  return response.ok ? response.json() : null;
}
