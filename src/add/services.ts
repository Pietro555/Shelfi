import { fetchArtistBio, fetchArtistBioOrThrow } from '@/artistBio/artistBio';
import { coverUrls, downloadCover } from '@/covers/covers';
import { downloadCoverFile, downloadImageFile } from '@/covers/coverFiles';
import { findDiscImageUrl } from '@/disc/discImage';
import { createMusicBrainzClient, NetworkError, USER_AGENT } from '@/musicbrainz/client';
import { OfflineError, onlineFetch } from '@/offline/offlineMode';
import type { ShelfDb } from '@/db/types';
import type { NewAlbum } from '@/shelf/types';

import { findKnownArtist } from './knownArtist';
import type { ExtrasDeps } from './releaseExtras';

/** Jedna instancja klienta na całą aplikację – wspólna kolejka limitu 1 zapytanie/s. */
export const musicBrainz = createMusicBrainzClient();

/** Dane wydania z MusicBrainz (tytuł, artyści, utwory) – bez dodatków, żeby podgląd pokazał się od razu. */
export function loadRelease(mbid: string): Promise<NewAlbum> {
  return musicBrainz.getRelease(mbid);
}

/** Zależności doładowania podglądu (`loadExtras`); znani artyści z podanej bazy. */
export function extrasDeps(db: ShelfDb): ExtrasDeps {
  return {
    knownArtist: (mbid) => findKnownArtist(db, mbid),
    fetchBio: fetchBioForArtist,
    downloadArtistImage: (url) => downloadImageFile(url, 'artist'),
    downloadCover: (urls) => downloadCover(urls, { download: downloadCoverFile }),
    findDiscImage,
    downloadDiscImage,
    fetchReleaseGroupGenres: musicBrainz.getReleaseGroupGenres,
    fetchReleaseGroupLinks: musicBrainz.getReleaseGroupLinks,
  };
}

const CAA_TIMEOUT_MS = 8000;
/** W tle nikt nie czeka, a Cover Art Archive bywa wolne (na telefonie udane odpowiedzi trwały nawet 5,4 s). */
const CAA_BACKGROUND_TIMEOUT_MS = 20_000;

/** JSON z adresu (Cover Art Archive); 404 = brak obrazów → `null`, inny błąd HTTP, sieci albo limit czasu → wyjątek. */
async function fetchJson(url: string, timeoutMs: number): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  // `fetch` z Expo zgłasza brak sieci jako `FetchError` (zwykły `Error`, nie `TypeError`), więc liczy się miejsce
  // błędu, a nie jego klasa: wysłanie zapytania i odczyt odpowiedzi psuje tylko połączenie.
  const network = (e: unknown): never => {
    if (e instanceof OfflineError) throw e;
    if (controller.signal.aborted) throw new NetworkError('Cover Art Archive nie odpowiada');
    throw new NetworkError(`Brak połączenia (${e instanceof Error ? e.message : String(e)})`);
  };
  try {
    const res = await onlineFetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: controller.signal,
    }).catch(network);
    if (res.status === 404) return null;
    if (res.status >= 500 || res.status === 429) throw new NetworkError(`Cover Art Archive: HTTP ${res.status}`);
    if (!res.ok) throw new Error(`Cover Art Archive: HTTP ${res.status}`);
    return JSON.parse(await res.text().catch(network));
  } finally {
    clearTimeout(timer);
  }
}

export const findDiscImage = (mbid: string) => findDiscImageUrl(mbid, (url) => fetchJson(url, CAA_TIMEOUT_MS));
/** Jak `findDiscImage`, z dłuższym limitem czasu – dla uzupełniania w tle. */
export const findDiscImageInBackground = (mbid: string) =>
  findDiscImageUrl(mbid, (url) => fetchJson(url, CAA_BACKGROUND_TIMEOUT_MS));
export const downloadDiscImage = (url: string) => downloadImageFile(url, 'disc');

/** Opis artysty dla podglądu: każdy błąd = bez opisu. */
export function fetchBioForArtist(artistMbid: string) {
  return fetchArtistBio(artistMbid, { mbFetchJson: musicBrainz.getArtistUrlRels, fetch: onlineFetch });
}

/** Opis artysty dla uzupełniania w tle: zapytania ustępują wyszukiwaniu, a błąd połączenia to wyjątek. */
export function fetchBioInBackground(artistMbid: string) {
  return fetchArtistBioOrThrow(artistMbid, {
    mbFetchJson: musicBrainz.background.getArtistUrlRels,
    fetch: onlineFetch,
  });
}

export { coverUrls };
