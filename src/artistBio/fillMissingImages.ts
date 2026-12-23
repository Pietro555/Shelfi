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

/** Postęp uzupełniania: `(gotowe, wszystkie)`. */
export type FillProgress = (done: number, total: number) => void;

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

  const report: FillReport = { missing: missing.length, filled: 0, noImage: 0, failed: 0, lastError: null };
  onProgress?.(0, missing.length);
  for (const [i, artist] of missing.entries()) {
    if (isCancelled()) {
      report.missing = i;
      break;
    }
    try {
      const bio = await deps.fetchBio(artist.mbid!);
      if (bio) {
        db.update(artists)
          .set({ bio: bio.bio, bioLang: bio.bioLang, bioSourceUrl: bio.bioSourceUrl })
          .where(and(eq(artists.id, artist.id), isNull(artists.bio)))
          .run();
      }
      if (!bio?.imageUrl) {
        report.noImage++;
        onProgress?.(i + 1, missing.length);
        continue;
      }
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
    onProgress?.(i + 1, missing.length);
  }
  return report;
}
