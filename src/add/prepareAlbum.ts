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
  /** Adres zdjęcia płyty (Cover Art Archive) albo `null`. */
  findDiscImage?: (mbid: string) => Promise<string | null>;
  downloadDiscImage?: (url: string) => Promise<string | null>;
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

  [album.coverPath, album.discImagePath] = await Promise.all([
    deps.downloadCover(coverUrls(mbid, album.releaseGroupMbid ?? null)),
    downloadDisc(mbid, deps),
  ]);
  return album;
}

/** Zdjęcie płyty to dodatek: brak albo błąd nie blokuje dodania. */
async function downloadDisc(mbid: string, deps: Deps): Promise<string | null> {
  if (!deps.findDiscImage || !deps.downloadDiscImage) return null;
  try {
    const url = await deps.findDiscImage(mbid);
    return url ? await deps.downloadDiscImage(url) : null;
  } catch {
    return null;
  }
}
