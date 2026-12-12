import type { ArtistBio } from '@/artistBio/artistBio';
import { coverUrls } from '@/covers/covers';
import type { MusicBrainzClient } from '@/musicbrainz/client';
import type { NewAlbum } from '@/shelf/types';

interface Deps {
  mb: Pick<MusicBrainzClient, 'getRelease'>;
  fetchBio: (artistMbid: string) => Promise<ArtistBio | null>;
  downloadCover: (urls: string[]) => Promise<string | null>;
  /** Pobiera zdjęcie artysty do pliku; `null` albo wyjątek = bez zdjęcia. */
  downloadArtistImage: (url: string) => Promise<string | null>;
}

/** Szczegóły wydania z MusicBrainz + opisy artystów + okładka zapisana lokalnie → album gotowy do dodania. */
export async function prepareAlbum(mbid: string, deps: Deps): Promise<NewAlbum> {
  const album = await deps.mb.getRelease(mbid);

  for (const credit of album.artists) {
    if (credit.artist.mbid) {
      const bio = await deps.fetchBio(credit.artist.mbid);
      if (bio) {
        const { imageUrl, ...text } = bio;
        Object.assign(credit.artist, text);
        if (imageUrl) {
          credit.artist.imagePath = await deps.downloadArtistImage(imageUrl).catch(() => null);
        }
      }
    }
  }

  album.coverPath = await deps.downloadCover(coverUrls(mbid, album.releaseGroupMbid ?? null));
  return album;
}
