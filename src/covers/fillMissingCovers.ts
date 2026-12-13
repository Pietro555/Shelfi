import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import type { FillReport } from '@/artistBio/fillMissingImages';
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
export async function fillMissingCovers(db: ShelfDb, deps: Deps): Promise<FillReport> {
  const missing = db
    .select({ id: albums.id, mbid: albums.mbid, releaseGroupMbid: albums.releaseGroupMbid })
    .from(albums)
    .where(and(isNotNull(albums.mbid), isNull(albums.coverPath)))
    .all();

  const report: FillReport = { missing: missing.length, filled: 0, noImage: 0, failed: 0, lastError: null };
  for (const album of missing) {
    try {
      const path = await deps.downloadCover(coverUrls(album.mbid!, album.releaseGroupMbid));
      if (!path) {
        report.noImage++;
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
        continue;
      }
      report.filled++;
    } catch (e) {
      report.failed++;
      report.lastError = e instanceof Error ? e.message : String(e);
    }
  }
  return report;
}

/** Komunikat dla użytkownika po uzupełnianiu okładek. */
export function coverFillMessage(r: FillReport): string {
  if (r.missing === 0) {
    return 'Wszystkie płyty z MusicBrainz mają już okładki.';
  }
  const parts = [`Uzupełnione okładki: ${r.filled}.`, `Bez okładki w Cover Art Archive: ${r.noImage}.`];
  if (r.failed > 0) {
    parts.push(`Nie udało się pobrać: ${r.failed}${r.lastError ? ` (${r.lastError})` : ''}.`);
  }
  return parts.join(' ');
}
