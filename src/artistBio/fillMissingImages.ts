import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import { artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';

import type { ArtistBio } from './artistBio';

interface Deps {
  fetchBio: (mbid: string) => Promise<ArtistBio | null>;
  download: (url: string) => Promise<string | null>;
}

/** Pobiera z Wikipedii (przez powiązania w MusicBrainz) zdjęcia artystom z mbid, którzy go nie mają (np. dodanym przed etapem 5). Zwraca liczbę uzupełnionych. */
export async function fillMissingArtistImages(db: ShelfDb, deps: Deps): Promise<number> {
  const missing = db
    .select({ id: artists.id, mbid: artists.mbid })
    .from(artists)
    .where(and(isNotNull(artists.mbid), isNull(artists.imagePath)))
    .all();

  let filled = 0;
  for (const artist of missing) {
    const bio = await deps.fetchBio(artist.mbid!);
    if (!bio?.imageUrl) {
      continue;
    }
    const path = await deps.download(bio.imageUrl).catch(() => null);
    if (path) {
      db.update(artists).set({ imagePath: path }).where(eq(artists.id, artist.id)).run();
      filled++;
    }
  }
  return filled;
}
