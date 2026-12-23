import { and, eq, isNotNull, notExists } from 'drizzle-orm';

import { albums, tracks } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import type { NewAlbum } from '@/shelf/types';

export interface VinylSidesDeps {
  /** Pełne wydanie z MusicBrainz (`mapRelease`: strony utworów i szacowane obroty). */
  getRelease: (mbid: string) => Promise<NewAlbum>;
}

export interface VinylSidesReport {
  /** Winyle z MusicBrainz bez stron utworów przed uzupełnianiem. */
  missing: number;
  filled: number;
  failed: number;
  lastError: string | null;
}

/**
 * Strony utworów i obroty dla winyli z MusicBrainz dodanych przed obsługą stron. Strona trafia do utworu o tej samej
 * płycie i pozycji; obroty tylko, gdy płyta ich nie ma (wybór z edycji zostaje). Płyta z błędem zostaje bez zmian.
 */
export async function fillVinylSides(
  db: ShelfDb,
  deps: VinylSidesDeps,
  onProgress?: (done: number, total: number) => void,
  isCancelled: () => boolean = () => false,
): Promise<VinylSidesReport> {
  const withSide = db
    .select({ id: tracks.id })
    .from(tracks)
    .where(and(eq(tracks.albumId, albums.id), isNotNull(tracks.side)));
  const missing = db
    .select({ id: albums.id, mbid: albums.mbid, speed: albums.speed })
    .from(albums)
    .where(
      and(eq(albums.source, 'MUSICBRAINZ'), eq(albums.format, 'VINYL'), isNotNull(albums.mbid), notExists(withSide)),
    )
    .all();

  const report: VinylSidesReport = { missing: missing.length, filled: 0, failed: 0, lastError: null };
  onProgress?.(0, missing.length);
  for (const [i, album] of missing.entries()) {
    if (isCancelled()) {
      report.missing = i;
      break;
    }
    try {
      const release = await deps.getRelease(album.mbid!);
      let changed = false;
      db.transaction((tx) => {
        const own = tx
          .select({ id: tracks.id, discNo: tracks.discNo, position: tracks.position })
          .from(tracks)
          .where(eq(tracks.albumId, album.id))
          .all();
        for (const t of release.tracks) {
          const match = t.side && own.find((o) => o.discNo === (t.discNo ?? 1) && o.position === t.position);
          if (!match) continue;
          tx.update(tracks).set({ side: t.side }).where(eq(tracks.id, match.id)).run();
          changed = true;
        }
        if (album.speed == null && release.speed != null) {
          tx.update(albums)
            .set({ speed: release.speed, speedGuessed: release.speedGuessed ?? true })
            .where(eq(albums.id, album.id))
            .run();
          changed = true;
        }
      });
      if (changed) report.filled++;
    } catch (e) {
      report.failed++;
      report.lastError = e instanceof Error ? e.message : String(e);
    }
    onProgress?.(i + 1, missing.length);
  }
  return report;
}
