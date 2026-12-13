import { inArray } from 'drizzle-orm';

import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { foldText } from '@/shelf/filterShelf';
import { listShelf } from '@/shelf/repository';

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
  /** Identyfikator MusicBrainz pierwszego artysty płyt; `null` = dyskografia niedostępna. */
  mbid: string | null;
  imagePath: string | null;
  /** Posortowane po roku i tytule (jak półka). */
  albums: OwnedAlbum[];
}

/** Płyty z półki tego artysty – ta sama zasada co grupowanie widoku „Artyści” (`foldText` opisu artysty). */
export function getArtistShelf(db: ShelfDb, name: string): ArtistShelf {
  const key = foldText(name);
  const items = listShelf(db).filter((i) => foldText(i.artistCredit) === key);
  if (items.length === 0) {
    return { name, mbid: null, imagePath: null, albums: [] };
  }
  const rows = db.query.albums
    .findMany({
      where: inArray(
        albums.id,
        items.map((i) => i.id),
      ),
      with: { albumArtists: { with: { artist: true }, orderBy: (aa, { asc }) => [asc(aa.position)] } },
    })
    .sync();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const firstArtists = rows.map((r) => r.albumArtists[0]?.artist).filter((a) => a !== undefined);
  return {
    name: items[0].artistCredit,
    mbid: firstArtists.find((a) => a.mbid)?.mbid ?? null,
    imagePath: items.find((i) => i.artistImagePath)?.artistImagePath ?? null,
    albums: items.map((i) => ({
      id: i.id,
      title: i.title,
      year: i.year,
      coverPath: i.coverPath,
      releaseGroupMbid: byId.get(i.id)?.releaseGroupMbid ?? null,
    })),
  };
}
