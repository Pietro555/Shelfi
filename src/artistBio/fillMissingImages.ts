import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import { artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';

import type { ArtistBio } from './artistBio';

interface Deps {
  fetchBio: (mbid: string) => Promise<ArtistBio | null>;
  download: (url: string) => Promise<string | null>;
}

export interface FillReport {
  /** Artyści z MusicBrainz bez zdjęcia przed uzupełnianiem. */
  missing: number;
  filled: number;
  /** Brak artykułu albo artykuł bez zdjęcia. */
  noImage: number;
  /** Zdjęcie jest, ale pobranie się nie udało. */
  failed: number;
  lastError: string | null;
}

/** Pobiera z Wikipedii (przez powiązania w MusicBrainz) zdjęcia artystom z mbid, którzy go nie mają (np. dodanym przed etapem 5). Zwraca liczbę uzupełnionych. */
export async function fillMissingArtistImages(db: ShelfDb, deps: Deps): Promise<FillReport> {
  const missing = db
    .select({ id: artists.id, mbid: artists.mbid })
    .from(artists)
    .where(and(isNotNull(artists.mbid), isNull(artists.imagePath)))
    .all();

  const report: FillReport = { missing: missing.length, filled: 0, noImage: 0, failed: 0, lastError: null };
  for (const artist of missing) {
    const bio = await deps.fetchBio(artist.mbid!);
    if (!bio?.imageUrl) {
      report.noImage++;
      continue;
    }
    try {
      const path = await deps.download(bio.imageUrl);
      if (!path) {
        throw new Error('pusty wynik pobierania');
      }
      db.update(artists).set({ imagePath: path }).where(eq(artists.id, artist.id)).run();
      report.filled++;
    } catch (e) {
      report.failed++;
      report.lastError = e instanceof Error ? e.message : String(e);
    }
  }
  return report;
}
