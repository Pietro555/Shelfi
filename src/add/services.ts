import { fetchArtistBio } from '@/artistBio/artistBio';
import { coverUrls, downloadCover } from '@/covers/covers';
import { downloadCoverFile, downloadImageFile } from '@/covers/coverFiles';
import { createMusicBrainzClient } from '@/musicbrainz/client';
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
  });
}

/** Opis i zdjęcie artysty (dla uzupełniania brakujących zdjęć). */
export function fetchBioForArtist(artistMbid: string) {
  return fetchArtistBio(artistMbid, { mbFetchJson: musicBrainz.getArtistUrlRels, fetch });
}

export { coverUrls };
