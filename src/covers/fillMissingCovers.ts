import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import type { FillProgress, FillReport } from '@/artistBio/fillMissingImages';
import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';

import { coverUrls } from './covers';

interface Deps {
  /** Pobiera pierwszą dostępną okładkę z listy adresów; `null`, gdy żadnej nie ma. */
  downloadCover: (urls: string[]) => Promise<string | null>;
  /** Kasuje pobrany plik, gdy okazał się niepotrzebny. */
  discard?: (path: string) => void;
}

/** Pobiera z Cover Art Archive okładki płytom z MusicBrainz, które jej nie mają (np. po zwolnieniu pamięci). */
export async function fillMissingCovers(
  db: ShelfDb,
  deps: Deps,
  onProgress?: FillProgress,
  isCancelled: () => boolean = () => false,
): Promise<FillReport> {
  const missing = db
    .select({ id: albums.id, mbid: albums.mbid, releaseGroupMbid: albums.releaseGroupMbid })
    .from(albums)
    .where(and(isNotNull(albums.mbid), isNull(albums.coverPath)))
    .all();

  const report: FillReport = { missing: missing.length, filled: 0, noImage: 0, failed: 0, lastError: null };
  onProgress?.(0, missing.length);
  for (const [i, album] of missing.entries()) {
    if (isCancelled()) {
      report.missing = i;
      break;
    }
    try {
      const path = await deps.downloadCover(coverUrls(album.mbid!, album.releaseGroupMbid));
      if (!path) {
        report.noImage++;
        onProgress?.(i + 1, missing.length);
        continue;
      }
      // Okładka mogła zostać ustawiona w edycji w trakcie pobierania – wtedy nie nadpisujemy.
      const result = db
        .update(albums)
        .set({ coverPath: path })
        .where(and(eq(albums.id, album.id), isNull(albums.coverPath)))
        .run() as { changes?: number };
      if (result.changes === 0) {
        deps.discard?.(path);
        onProgress?.(i + 1, missing.length);
        continue;
      }
      report.filled++;
    } catch (e) {
      report.failed++;
      report.lastError = e instanceof Error ? e.message : String(e);
    }
    onProgress?.(i + 1, missing.length);
  }
  return report;
}
