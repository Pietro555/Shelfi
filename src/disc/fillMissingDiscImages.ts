import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import type { FillReport } from '@/artistBio/fillMissingImages';
import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';

interface Deps {
  findDiscImage: (mbid: string) => Promise<string | null>;
  download: (url: string) => Promise<string | null>;
}

/** Pobiera zdjęcia płyt (Cover Art Archive) albumom z MusicBrainz, które go nie mają. */
export async function fillMissingDiscImages(db: ShelfDb, deps: Deps): Promise<FillReport> {
  const missing = db
    .select({ id: albums.id, mbid: albums.mbid })
    .from(albums)
    .where(and(isNotNull(albums.mbid), isNull(albums.discImagePath)))
    .all();

  const report: FillReport = { missing: missing.length, filled: 0, noImage: 0, failed: 0, lastError: null };
  for (const album of missing) {
    try {
      const url = await deps.findDiscImage(album.mbid!);
      if (!url) {
        report.noImage++;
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
  }
  return report;
}

/** Komunikat dla użytkownika po uzupełnianiu zdjęć płyt. */
export function discFillMessage(r: FillReport): string {
  if (r.missing === 0) {
    return 'Wszystkie płyty z MusicBrainz mają już sprawdzone zdjęcia.';
  }
  const parts = [`Uzupełnione zdjęcia płyt: ${r.filled}.`, `Bez zdjęcia w Cover Art Archive: ${r.noImage}.`];
  if (r.failed > 0) {
    parts.push(`Nie udało się pobrać: ${r.failed}${r.lastError ? ` (${r.lastError})` : ''}.`);
  }
  return parts.join(' ');
}
