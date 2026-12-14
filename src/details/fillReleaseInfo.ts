import { and, eq, isNotNull, isNull, or } from 'drizzle-orm';

import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import type { NewAlbum } from '@/shelf/types';

export interface ReleaseInfoDeps {
  /** Pełne wydanie z MusicBrainz (`mapRelease`: numer katalogowy i kraj, '' gdy MB ich nie ma). */
  getRelease: (mbid: string) => Promise<NewAlbum>;
}

export interface ReleaseInfoReport {
  /** Płyty z MusicBrainz bez sprawdzonego numeru katalogowego lub kraju przed uzupełnianiem. */
  missing: number;
  /** Płyty, które dostały numer albo kraj. */
  filled: number;
  failed: number;
  lastError: string | null;
}

/**
 * Numer katalogowy i kraj wydania dla płyt z MusicBrainz dodanych przed ich obsługą (`null` = nie sprawdzano).
 * Uzupełniane jest tylko brakujące pole; brak danych w MB zapisuje się jako '' (następne uzupełnianie pomija płytę).
 * Płyta z błędem zostaje bez zmian.
 */
export async function fillReleaseInfo(
  db: ShelfDb,
  deps: ReleaseInfoDeps,
  onProgress?: (done: number, total: number) => void,
): Promise<ReleaseInfoReport> {
  const missing = db
    .select({ id: albums.id, mbid: albums.mbid, catalogNumber: albums.catalogNumber, country: albums.country })
    .from(albums)
    .where(
      and(
        eq(albums.source, 'MUSICBRAINZ'),
        isNotNull(albums.mbid),
        or(isNull(albums.catalogNumber), isNull(albums.country)),
      ),
    )
    .all();

  const report: ReleaseInfoReport = { missing: missing.length, filled: 0, failed: 0, lastError: null };
  onProgress?.(0, missing.length);
  for (const [i, album] of missing.entries()) {
    try {
      const release = await deps.getRelease(album.mbid!);
      const catalogNumber = album.catalogNumber ?? release.catalogNumber ?? '';
      const country = album.country ?? release.country ?? '';
      db.update(albums).set({ catalogNumber, country }).where(eq(albums.id, album.id)).run();
      const gained = (album.catalogNumber === null && catalogNumber) || (album.country === null && country);
      if (gained) report.filled++;
    } catch (e) {
      report.failed++;
      report.lastError = e instanceof Error ? e.message : String(e);
    }
    onProgress?.(i + 1, missing.length);
  }
  return report;
}

/** Komunikat po uzupełnianiu numeru katalogowego i kraju. */
export function releaseInfoMessage(r: ReleaseInfoReport): string {
  if (r.missing === 0) {
    return 'Wszystkie płyty z MusicBrainz mają już sprawdzony numer katalogowy i kraj.';
  }
  const parts = [`Uzupełnione płyty: ${r.filled}.`];
  const unchanged = r.missing - r.filled - r.failed;
  if (unchanged > 0) parts.push(`Bez danych w MusicBrainz: ${unchanged}.`);
  if (r.failed > 0) parts.push(`Nie udało się: ${r.failed}${r.lastError ? ` (${r.lastError})` : ''}.`);
  return parts.join(' ');
}
