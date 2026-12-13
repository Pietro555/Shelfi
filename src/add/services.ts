import { fetchArtistBio } from '@/artistBio/artistBio';
import { coverUrls, downloadCover } from '@/covers/covers';
import { downloadCoverFile, downloadImageFile } from '@/covers/coverFiles';
import { findDiscImageUrl } from '@/disc/discImage';
import { createMusicBrainzClient, USER_AGENT } from '@/musicbrainz/client';
import type { NewAlbum } from '@/shelf/types';

import { prepareAlbum } from './prepareAlbum';

/** Jedna instancja klienta na całą aplikację – wspólna kolejka limitu 1 zapytanie/s. */
export const musicBrainz = createMusicBrainzClient();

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

/** JSON z adresu (Cover Art Archive) albo `null` przy 404/błędzie HTTP. */
async function fetchJson(url: string): Promise<unknown | null> {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } });
  return res.ok ? res.json() : null;
}

export const findDiscImage = (mbid: string) => findDiscImageUrl(mbid, fetchJson);
export const downloadDiscImage = (url: string) => downloadImageFile(url, 'disc');

/** Opis i zdjęcie artysty (dla uzupełniania brakujących zdjęć). */
export function fetchBioForArtist(artistMbid: string) {
  return fetchArtistBio(artistMbid, { mbFetchJson: musicBrainz.getArtistUrlRels, fetch });
}

export { coverUrls };
