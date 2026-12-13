import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { topGenres } from '@/musicbrainz/genres';
import type { MbGenre } from '@/musicbrainz/types';

export interface ReleaseDetails {
  /** Gatunki samego wydania (już przycięte do maks. 3). */
  genres: string[];
  spotifyUrl: string | null;
  youtubeUrl: string | null;
  releaseGroupMbid: string | null;
}

export interface DetailsDeps {
  getReleaseDetails: (mbid: string) => Promise<ReleaseDetails>;
  getReleaseGroupGenres: (releaseGroupMbid: string) => Promise<MbGenre[]>;
}

export interface DetailsReport {
  /** Płyty z MusicBrainz bez sprawdzonych gatunków przed uzupełnianiem. */
  missing: number;
  filled: number;
  failed: number;
  lastError: string | null;
}

/**
 * Gatunki i linki do odsłuchu dla płyt z MusicBrainz, które ich jeszcze nie mają (`genres = null`).
 * Płyta z błędem zostaje z `null`, więc kolejne uzupełnianie spróbuje ponownie.
 */
export async function fillMissingDetails(
  db: ShelfDb,
  deps: DetailsDeps,
  onProgress?: (done: number, total: number) => void,
): Promise<DetailsReport> {
  const missing = db
    .select({ id: albums.id, mbid: albums.mbid, releaseGroupMbid: albums.releaseGroupMbid })
    .from(albums)
    .where(and(eq(albums.source, 'MUSICBRAINZ'), isNotNull(albums.mbid), isNull(albums.genres)))
    .all();

  const report: DetailsReport = { missing: missing.length, filled: 0, failed: 0, lastError: null };
  onProgress?.(0, missing.length);
  for (const [i, album] of missing.entries()) {
    try {
      const details = await deps.getReleaseDetails(album.mbid!);
      const rg = album.releaseGroupMbid ?? details.releaseGroupMbid;
      const groupGenres = rg ? topGenres(await deps.getReleaseGroupGenres(rg)) : [];
      db.update(albums)
        .set({
          genres: JSON.stringify(groupGenres.length ? groupGenres : details.genres),
          ...(details.spotifyUrl ? { spotifyUrl: details.spotifyUrl } : {}),
          ...(details.youtubeUrl ? { youtubeUrl: details.youtubeUrl } : {}),
        })
        .where(eq(albums.id, album.id))
        .run();
      report.filled++;
    } catch (e) {
      report.failed++;
      report.lastError = e instanceof Error ? e.message : String(e);
    }
    onProgress?.(i + 1, missing.length);
  }
  return report;
}

/** Komunikat po uzupełnianiu gatunków i linków. */
export function detailsFillMessage(r: DetailsReport): string {
  if (r.missing === 0) {
    return 'Wszystkie płyty z MusicBrainz mają już sprawdzone gatunki i linki.';
  }
  const parts = [`Uzupełnione płyty: ${r.filled}.`];
  if (r.failed > 0) {
    parts.push(`Nie udało się: ${r.failed}${r.lastError ? ` (${r.lastError})` : ''}.`);
  }
  return parts.join(' ');
}
