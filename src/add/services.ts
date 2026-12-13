import { fetchArtistBio } from '@/artistBio/artistBio';
import { coverUrls, downloadCover } from '@/covers/covers';
import { downloadCoverFile, downloadImageFile } from '@/covers/coverFiles';
import { findDiscImageUrl } from '@/disc/discImage';
import { createMusicBrainzClient, USER_AGENT } from '@/musicbrainz/client';
import type { ShelfDb } from '@/db/types';
import type { NewAlbum } from '@/shelf/types';

import { findKnownArtist } from './knownArtist';
import type { ExtrasDeps } from './releaseExtras';

import { prepareAlbum } from './prepareAlbum';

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
  };
}

export function loadReleaseForShelf(mbid: string): Promise<NewAlbum> {
  return prepareAlbum(mbid, {
    mb: musicBrainz,
    fetchBio: fetchBioForArtist,
    downloadCover: (urls) => downloadCover(urls, { download: downloadCoverFile }),
    downloadArtistImage: (url) => downloadImageFile(url, 'artist'),
    findDiscImage,
    downloadDiscImage,
  });
}

const CAA_TIMEOUT_MS = 8000;

/** JSON z adresu (Cover Art Archive); 404 = brak obrazów → `null`, inny błąd HTTP, sieci albo limit czasu → wyjątek. */
async function fetchJson(url: string): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CAA_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Cover Art Archive: HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    if (controller.signal.aborted) throw new Error('Cover Art Archive nie odpowiada');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export const findDiscImage = (mbid: string) => findDiscImageUrl(mbid, fetchJson);
export const downloadDiscImage = (url: string) => downloadImageFile(url, 'disc');

/** Opis i zdjęcie artysty (dla uzupełniania brakujących zdjęć). */
export function fetchBioForArtist(artistMbid: string) {
  return fetchArtistBio(artistMbid, { mbFetchJson: musicBrainz.getArtistUrlRels, fetch });
}

export { coverUrls };
