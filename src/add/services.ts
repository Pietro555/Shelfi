import { fetchArtistBio } from '@/artistBio/artistBio';
import { coverUrls, downloadCover } from '@/covers/covers';
import { downloadCoverFile } from '@/covers/coverFiles';
import { createMusicBrainzClient } from '@/musicbrainz/client';
import type { NewAlbum } from '@/shelf/types';

import { prepareAlbum } from './prepareAlbum';

/** Jedna instancja klienta na całą aplikację – wspólna kolejka limitu 1 zapytanie/s. */
export const musicBrainz = createMusicBrainzClient();

export function loadReleaseForShelf(mbid: string): Promise<NewAlbum> {
  return prepareAlbum(mbid, {
    mb: musicBrainz,
    fetchBio: (artistMbid) =>
      fetchArtistBio(artistMbid, {
        mbFetchJson: musicBrainz.getArtistUrlRels,
        fetch,
      }),
    downloadCover: (urls) => downloadCover(urls, { download: downloadCoverFile }),
  });
}

export { coverUrls };
