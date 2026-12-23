import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import type { FillProgress, FillReport } from '@/artistBio/fillMissingImages';
import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';

interface Deps {
  findDiscImage: (mbid: string) => Promise<string | null>;
  download: (url: string) => Promise<string | null>;
}

/** Pobiera zdjęcia płyt (Cover Art Archive) albumom z MusicBrainz, które go nie mają. */
export async function fillMissingDiscImages(
  db: ShelfDb,
  deps: Deps,
  onProgress?: FillProgress,
  isCancelled: () => boolean = () => false,
): Promise<FillReport> {
  const missing = db
    .select({ id: albums.id, mbid: albums.mbid })
    .from(albums)
    .where(and(isNotNull(albums.mbid), isNull(albums.discImagePath)))
    .all();

  const report: FillReport = { missing: missing.length, filled: 0, noImage: 0, failed: 0, lastError: null };
  onProgress?.(0, missing.length);
  for (const [i, album] of missing.entries()) {
    if (isCancelled()) {
      report.missing = i;
      break;
    }
    try {
      const url = await deps.findDiscImage(album.mbid!);
      if (!url) {
        report.noImage++;
        onProgress?.(i + 1, missing.length);
        continue;
      }
      const path = await deps.download(url);
      if (!path) {
        throw new Error('pusty wynik pobierania');
      }
      db.update(albums).set({ discImagePath: path }).where(eq(albums.id, album.id)).run();
      report.filled++;
    } catch (e) {
      report.failed++;
      report.lastError = e instanceof Error ? e.message : String(e);
    }
    onProgress?.(i + 1, missing.length);
  }
  return report;
}
