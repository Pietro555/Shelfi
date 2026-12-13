import { useCallback, useEffect, useState } from 'react';

import { musicBrainz } from '@/add/services';

import { fetchDiscography, type BrowseReleaseGroups, type DiscographyEntry } from './discography';

export type DiscographyState =
  | { status: 'unavailable' }
  | { status: 'loading' }
  | { status: 'ready'; entries: DiscographyEntry[] }
  | { status: 'error'; message: string };

/** Dyskografie pobrane w tej sesji aplikacji (bez zapisu w bazie). */
const cache = new Map<string, DiscographyEntry[]>();

export function clearDiscographyCache(): void {
  cache.clear();
}

const defaultBrowse: BrowseReleaseGroups = (mbid, offset) => musicBrainz.browseReleaseGroups(mbid, offset);

/** Dyskografia artysty z MusicBrainz (wspólna kolejka 1 zapytanie/s); `null` = artysta bez identyfikatora. */
export function useDiscography(artistMbid: string | null, browse: BrowseReleaseGroups = defaultBrowse) {
  const [attempt, setAttempt] = useState(0);
  /** Wynik ostatniego zapytania – ważny tylko dla tego artysty i tej próby. */
  const [failure, setFailure] = useState<{ mbid: string; attempt: number; message: string } | null>(null);
  const [, setLoaded] = useState(0);

  useEffect(() => {
    if (!artistMbid || cache.has(artistMbid)) return;
    let active = true;
    fetchDiscography(browse, artistMbid).then(
      (entries) => {
        cache.set(artistMbid, entries);
        if (active) setLoaded((n) => n + 1);
      },
      (e: unknown) => {
        if (active) setFailure({ mbid: artistMbid, attempt, message: e instanceof Error ? e.message : String(e) });
      },
    );
    return () => {
      active = false;
    };
  }, [artistMbid, browse, attempt]);

  let state: DiscographyState;
  const cached = artistMbid ? cache.get(artistMbid) : undefined;
  if (!artistMbid) state = { status: 'unavailable' };
  else if (cached) state = { status: 'ready', entries: cached };
  else if (failure && failure.mbid === artistMbid && failure.attempt === attempt)
    state = { status: 'error', message: failure.message };
  else state = { status: 'loading' };

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
