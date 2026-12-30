import { eq, inArray } from 'drizzle-orm';

import { albumArtists, albums, artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { foldText } from '@/shelf/filterShelf';

import { compareByYearTitle } from './discography';

export interface OwnedAlbum {
  id: string;
  title: string;
  year: number | null;
  coverPath: string | null;
  /** Grupa wydań MusicBrainz; `null` dla płyt dodanych ręcznie. */
  releaseGroupMbid: string | null;
}

export interface ArtistShelf {
  /** Nazwa jak na półce (albo podana, gdy artysty nie ma). */
  name: string;
  /** Identyfikator MusicBrainz artysty; `null` = dyskografia niedostępna. */
  mbid: string | null;
  imagePath: string | null;
  /** Posortowane po roku i tytule (jak półka). */
  albums: OwnedAlbum[];
}

/**
 * Płyty z półki tego artysty (także wspólne z innymi) – ta sama zasada co grupowanie widoku „Artyści”
 * (`foldText` nazwy każdego artysty płyty).
 */
export function getArtistShelf(db: ShelfDb, name: string): ArtistShelf {
  const key = foldText(name);
  const matching = db
    .select({ id: artists.id, name: artists.name, mbid: artists.mbid, imagePath: artists.imagePath })
    .from(artists)
    .all()
    .filter((a) => foldText(a.name) === key);
  const owned = matching.length
    ? db
        .selectDistinct({
          id: albums.id,
          title: albums.title,
          year: albums.year,
          coverPath: albums.coverPath,
          releaseGroupMbid: albums.releaseGroupMbid,
        })
        .from(albums)
        .innerJoin(albumArtists, eq(albumArtists.albumId, albums.id))
        .where(
          inArray(
            albumArtists.artistId,
            matching.map((a) => a.id),
          ),
        )
        .all()
    : [];
  if (owned.length === 0) {
    return { name, mbid: null, imagePath: null, albums: [] };
  }
  const withMbid = matching.find((a) => a.mbid);
  return {
    name: (withMbid ?? matching[0]).name,
    mbid: withMbid?.mbid ?? null,
    imagePath: withMbid?.imagePath ?? matching.find((a) => a.imagePath)?.imagePath ?? null,
    albums: owned.sort(compareByYearTitle),
  };
}
