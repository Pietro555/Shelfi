import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import { artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { fillEach, type FillProgress, type FillReport } from '@/enrich/fillEach';

import type { ArtistBio } from './artistBio';

interface Deps {
  fetchBio: (mbid: string) => Promise<ArtistBio | null>;
  download: (url: string) => Promise<string | null>;
}

/** Pobiera z Wikipedii (przez powiązania w MusicBrainz) zdjęcia artystom z mbid, którzy go nie mają (np. dodanym przed etapem 5). Brakujący opis zapisuje przy okazji. */
export async function fillMissingArtistImages(
  db: ShelfDb,
  deps: Deps,
  onProgress?: FillProgress,
  isCancelled: () => boolean = () => false,
): Promise<FillReport> {
  const missing = db
    .select({ id: artists.id, mbid: artists.mbid })
    .from(artists)
    .where(and(isNotNull(artists.mbid), isNull(artists.imagePath)))
    .all();

  const work = async (artist: (typeof missing)[number]) => {
    // Ponowienie idzie po czasie: zdjęcie mogło już przyjść z kolejki w tle.
    const stillMissing = and(eq(artists.id, artist.id), isNull(artists.imagePath));
    if (!db.select({ id: artists.id }).from(artists).where(stillMissing).get()) return 'skipped';
    const bio = await deps.fetchBio(artist.mbid!);
    if (bio) {
      db.update(artists)
        .set({ bio: bio.bio, bioLang: bio.bioLang, bioSourceUrl: bio.bioSourceUrl })
        .where(and(eq(artists.id, artist.id), isNull(artists.bio)))
        .run();
    }
    if (!bio?.imageUrl) return 'noImage';
    const path = await deps.download(bio.imageUrl);
    if (!path) throw new Error('pusty wynik pobierania');
    db.update(artists).set({ imagePath: path }).where(eq(artists.id, artist.id)).run();
    return 'filled';
  };
  return fillEach(missing, work, onProgress, isCancelled);
}
