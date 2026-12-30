import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { fillEach, type FillProgress, type FillReport } from '@/enrich/fillEach';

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

  const work = async (album: (typeof missing)[number]) => {
    // Ponowienie idzie po czasie: zdjęcie mogło już przyjść z kolejki w tle.
    const stillMissing = and(eq(albums.id, album.id), isNull(albums.discImagePath));
    if (!db.select({ id: albums.id }).from(albums).where(stillMissing).get()) return 'skipped';
    const url = await deps.findDiscImage(album.mbid!);
    if (!url) return 'noImage';
    const path = await deps.download(url);
    if (!path) throw new Error('pusty wynik pobierania');
    db.update(albums).set({ discImagePath: path }).where(eq(albums.id, album.id)).run();
    return 'filled';
  };
  return fillEach(missing, work, onProgress, isCancelled);
}
