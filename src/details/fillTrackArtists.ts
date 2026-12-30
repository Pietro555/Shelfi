import { and, eq, exists, isNotNull, isNull } from 'drizzle-orm';

import { albums, tracks } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { foldText } from '@/shelf/filterShelf';
import type { NewAlbum, TrackInput } from '@/shelf/types';

export interface TrackArtistsDeps {
  /** Pełne wydanie z MusicBrainz (`mapRelease`: wykonawca utworu, '' gdy taki jak artysta płyty). */
  getRelease: (mbid: string) => Promise<NewAlbum>;
}

export interface TrackArtistsReport {
  /** Płyty z MusicBrainz z niesprawdzonymi wykonawcami utworów przed uzupełnianiem. */
  missing: number;
  /** Płyty, które dostały wykonawcę co najmniej jednego utworu. */
  filled: number;
  failed: number;
  lastError: string | null;
}

interface OwnTrack {
  discNo: number;
  position: number;
  title: string;
}

const titleOf = (t: { title: string }) => foldText(t.title.trim());

/**
 * Wykonawca utworu z półki według wydania z MB. Lista mogła być edytowana, więc najpierw liczy się tytuł, a sama
 * pozycja tylko przy tytule poprawionym ręcznie (nie ma go w wydaniu, a tytułu z tej pozycji nie ma na półce).
 */
function creditFor(track: OwnTrack, own: OwnTrack[], release: TrackInput[]): string {
  const title = titleOf(track);
  const at = release.find((r) => (r.discNo ?? 1) === track.discNo && r.position === track.position);
  if (at && titleOf(at) === title) return at.artistCredit ?? '';
  const sameTitle = new Set(release.filter((r) => titleOf(r) === title).map((r) => r.artistCredit ?? ''));
  if (sameTitle.size > 0) return sameTitle.size === 1 ? [...sameTitle][0] : '';
  return at && !own.some((o) => titleOf(o) === titleOf(at)) ? (at.artistCredit ?? '') : '';
}

/**
 * Wykonawcy utworów dla płyt z MusicBrainz dodanych przed ich obsługą (`null` = nie sprawdzano). Wpisani ręcznie
 * zostają. Płyta z nowym wykonawcą dostaje `updatedAt` (inaczej automatyczna kopia pominęłaby zmianę), a sprawdzona
 * bez nowych danych nie. Płyta z błędem zostaje bez zmian.
 */
export async function fillTrackArtists(
  db: ShelfDb,
  deps: TrackArtistsDeps,
  onProgress?: (done: number, total: number) => void,
  isCancelled: () => boolean = () => false,
  now: () => number = Date.now,
): Promise<TrackArtistsReport> {
  const unchecked = db
    .select({ id: tracks.id })
    .from(tracks)
    .where(and(eq(tracks.albumId, albums.id), isNull(tracks.artistCredit)));
  const missing = db
    .select({ id: albums.id, mbid: albums.mbid })
    .from(albums)
    .where(and(eq(albums.source, 'MUSICBRAINZ'), isNotNull(albums.mbid), exists(unchecked)))
    .all();

  const report: TrackArtistsReport = { missing: missing.length, filled: 0, failed: 0, lastError: null };
  onProgress?.(0, missing.length);
  for (const [i, album] of missing.entries()) {
    if (isCancelled()) {
      report.missing = i;
      break;
    }
    try {
      const release = await deps.getRelease(album.mbid!);
      const gained = db.transaction((tx) => {
        const own = tx.select().from(tracks).where(eq(tracks.albumId, album.id)).all();
        let any = false;
        for (const track of own) {
          if (track.artistCredit !== null) continue;
          const artistCredit = creditFor(track, own, release.tracks);
          tx.update(tracks).set({ artistCredit }).where(eq(tracks.id, track.id)).run();
          any ||= artistCredit !== '';
        }
        if (any) tx.update(albums).set({ updatedAt: now() }).where(eq(albums.id, album.id)).run();
        return any;
      });
      if (gained) report.filled++;
    } catch (e) {
      report.failed++;
      report.lastError = e instanceof Error ? e.message : String(e);
    }
    onProgress?.(i + 1, missing.length);
  }
  return report;
}
