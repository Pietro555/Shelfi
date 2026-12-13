import { and, eq, isNotNull, isNull, or } from 'drizzle-orm';

import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { topGenres } from '@/musicbrainz/genres';
import type { StreamingLinks } from '@/musicbrainz/streamingLinks';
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
  getReleaseGroupLinks: (releaseGroupMbid: string) => Promise<StreamingLinks>;
}

export interface DetailsReport {
  /** Płyty z MusicBrainz bez sprawdzonych gatunków albo bez linku do odsłuchu przed uzupełnianiem. */
  missing: number;
  filled: number;
  failed: number;
  lastError: string | null;
}

/**
 * Gatunki i linki do odsłuchu dla płyt z MusicBrainz, które ich jeszcze nie mają (`genres = null` albo brak
 * linku Spotify/YouTube). Linki szukane najpierw przy wydaniu, potem w całej grupie wydań (zwykle przy wydaniu
 * cyfrowym). Płyta z błędem zostaje bez zmian, więc kolejne uzupełnianie spróbuje ponownie.
 */
export async function fillMissingDetails(
  db: ShelfDb,
  deps: DetailsDeps,
  onProgress?: (done: number, total: number) => void,
): Promise<DetailsReport> {
  const missing = db
    .select({
      id: albums.id,
      mbid: albums.mbid,
      releaseGroupMbid: albums.releaseGroupMbid,
      genres: albums.genres,
      spotifyUrl: albums.spotifyUrl,
      youtubeUrl: albums.youtubeUrl,
    })
    .from(albums)
    .where(
      and(
        eq(albums.source, 'MUSICBRAINZ'),
        isNotNull(albums.mbid),
        or(isNull(albums.genres), isNull(albums.spotifyUrl), isNull(albums.youtubeUrl)),
      ),
    )
    .all();

  const report: DetailsReport = { missing: missing.length, filled: 0, failed: 0, lastError: null };
  onProgress?.(0, missing.length);
  for (const [i, album] of missing.entries()) {
    try {
      let genres: string[] | null = null;
      let spotifyUrl = album.spotifyUrl;
      let youtubeUrl = album.youtubeUrl;
      let rg = album.releaseGroupMbid;
      if (album.genres === null) {
        const details = await deps.getReleaseDetails(album.mbid!);
        rg = rg ?? details.releaseGroupMbid;
        const groupGenres = rg ? topGenres(await deps.getReleaseGroupGenres(rg)) : [];
        genres = groupGenres.length ? groupGenres : details.genres;
        spotifyUrl = spotifyUrl ?? details.spotifyUrl;
        youtubeUrl = youtubeUrl ?? details.youtubeUrl;
      }
      if (rg && (!spotifyUrl || !youtubeUrl)) {
        const group = await deps.getReleaseGroupLinks(rg);
        spotifyUrl = spotifyUrl ?? group.spotifyUrl;
        youtubeUrl = youtubeUrl ?? group.youtubeUrl;
      }
      const changes = {
        ...(genres !== null ? { genres: JSON.stringify(genres) } : {}),
        ...(spotifyUrl && spotifyUrl !== album.spotifyUrl ? { spotifyUrl } : {}),
        ...(youtubeUrl && youtubeUrl !== album.youtubeUrl ? { youtubeUrl } : {}),
      };
      if (Object.keys(changes).length > 0) {
        db.update(albums).set(changes).where(eq(albums.id, album.id)).run();
        report.filled++;
      }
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
  const unchanged = r.missing - r.filled - r.failed;
  if (unchanged > 0) {
    parts.push(`Bez nowych danych w MusicBrainz: ${unchanged}.`);
  }
  if (r.failed > 0) {
    parts.push(`Nie udało się: ${r.failed}${r.lastError ? ` (${r.lastError})` : ''}.`);
  }
  return parts.join(' ');
}
