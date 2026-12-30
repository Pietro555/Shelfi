import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { fillEach, type FillProgress, type FillReport } from '@/enrich/fillEach';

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

  const work = async (album: (typeof missing)[number]) => {
    const stillMissing = and(eq(albums.id, album.id), isNull(albums.coverPath));
    // Ponowienie idzie po czasie: okładka mogła już przyjść z kolejki w tle albo z edycji.
    if (!db.select({ id: albums.id }).from(albums).where(stillMissing).get()) return 'skipped';
    const path = await deps.downloadCover(coverUrls(album.mbid!, album.releaseGroupMbid));
    if (!path) return 'noImage';
    // Okładka mogła zostać ustawiona w edycji w trakcie pobierania – wtedy nie nadpisujemy.
    const result = db.update(albums).set({ coverPath: path }).where(stillMissing).run() as { changes?: number };
    if (result.changes === 0) {
      deps.discard?.(path);
      return 'skipped';
    }
    return 'filled';
  };
  return fillEach(missing, work, onProgress, isCancelled);
}
