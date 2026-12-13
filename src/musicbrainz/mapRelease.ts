import { guessDiscColor } from '@/disc/discColors';
import type { NewAlbum } from '@/shelf/types';

import { topGenres } from './genres';
import { streamingLinks } from './streamingLinks';
import type { MbArtistCredit, MbRelease, ReleaseCandidate } from './types';

export function yearFromDate(date: string | undefined): number | null {
  const match = /^(\d{4})/.exec(date ?? '');
  return match ? Number(match[1]) : null;
}

export function artistCreditText(credits: MbArtistCredit[] | undefined): string {
  return (credits ?? []).map((c) => `${c.name ?? c.artist?.name ?? ''}${c.joinphrase ?? ''}`).join('');
}

function firstLabel(release: MbRelease): string | null {
  return release['label-info']?.find((li) => li.label?.name)?.label?.name ?? null;
}

export function thumbnailUrl(mbid: string): string {
  return `https://coverartarchive.org/release/${mbid}/front-250`;
}

export function mapCandidate(release: MbRelease): ReleaseCandidate {
  const media = release.media ?? [];
  return {
    mbid: release.id,
    releaseGroupMbid: release['release-group']?.id ?? null,
    title: release.title ?? '',
    artistCredit: artistCreditText(release['artist-credit']),
    year: yearFromDate(release.date),
    country: release.country ?? null,
    label: firstLabel(release),
    barcode: release.barcode || null,
    formats: media.map((m) => m.format ?? 'Nieznany nośnik'),
    trackCount: release['track-count'] ?? media.reduce((sum, m) => sum + (m['track-count'] ?? 0), 0),
    thumbnailUrl: thumbnailUrl(release.id),
  };
}

/** Szczegóły wydania (lookup z inc=recordings+artist-credits+labels+release-groups+genres+url-rels) → album. */
export function mapRelease(json: unknown): NewAlbum {
  const release = json as MbRelease;
  const media = release.media ?? [];
  const isVinyl = media.some((m) => /vinyl/i.test(m.format ?? ''));
  const releaseGenres = topGenres(release.genres);

  return {
    mbid: release.id,
    releaseGroupMbid: release['release-group']?.id ?? null,
    source: 'MUSICBRAINZ',
    title: release.title ?? '',
    year: yearFromDate(release.date),
    label: firstLabel(release),
    barcode: release.barcode || null,
    format: isVinyl ? 'VINYL' : 'CD',
    discColor: isVinyl ? guessDiscColor(release.disambiguation) : null,
    // Bez gatunków wydania: null (nie sprawdzano) – podgląd i uzupełnianie dociągają gatunki grupy wydań.
    genres: releaseGenres.length ? releaseGenres : null,
    ...streamingLinks(release.relations),
    artists: (release['artist-credit'] ?? []).map((credit, i, all) => ({
      artist: {
        mbid: credit.artist?.id ?? null,
        name: credit.artist?.name ?? credit.name ?? '',
        sortName: credit.artist?.['sort-name'] ?? null,
        type: credit.artist?.type ?? undefined,
        country: credit.artist?.country ?? undefined,
      },
      joinPhrase: i < all.length - 1 ? credit.joinphrase || null : null,
    })),
    tracks: media.flatMap((m, mi) =>
      (m.tracks ?? []).map((t, ti) => ({
        discNo: m.position ?? mi + 1,
        position: t.position ?? ti + 1,
        title: t.title ?? '',
        lengthMs: t.length ?? null,
      })),
    ),
  };
}
