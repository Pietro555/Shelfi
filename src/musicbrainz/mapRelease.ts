import { guessDiscColor } from '@/disc/discColors';
import type { AlbumFormat, NewAlbum, VinylSpeed } from '@/shelf/types';

import { topGenres } from './genres';
import { streamingLinks } from './streamingLinks';
import type { MbArtistCredit, MbMedium, MbRelease, MbTrack, ReleaseCandidate } from './types';

const VINYL = /vinyl/i;
/** CD i jego odmiany: SACD, HDCD, SHM-CD, Blu-spec CD, Enhanced CD, CD-R… (ale nie „CDV” ani „VCD”). */
const CD_LIKE = /(^|[\s-])(SA|HD)?CD(-R)?($|\s)|SACD/i;

/** Format płyty z nośników wydania: winyl, CD (także CD+DVD) albo „Inne” (cyfrowe, kaseta, DVD…). */
export function formatFromMedia(media: Pick<MbMedium, 'format'>[]): AlbumFormat {
  const formats = media.map((m) => m.format ?? '');
  if (formats.some((f) => VINYL.test(f))) return 'VINYL';
  if (formats.some((f) => CD_LIKE.test(f))) return 'CD';
  return 'OTHER';
}

/** Strona winyla z numeru utworu MB („A1” → „A”, „B” → „B”); numer bez litery → brak. */
export function sideFromNumber(number: string | undefined): string | undefined {
  const match = /^([A-Z])\d*$/i.exec(number?.trim() ?? '');
  return match ? match[1].toUpperCase() : undefined;
}

/**
 * Obroty winyla zgadnięte z danych MB (MB nie ma takiego pola): „45/78 RPM” w opisie wydania lub nazwie nośnika,
 * potem 7" → 45, a reszta (LP, 12", 10") → 33.
 */
export function guessSpeed(release: Pick<MbRelease, 'disambiguation' | 'media'>): VinylSpeed {
  const media = release.media ?? [];
  const text = [release.disambiguation, ...media.map((m) => m.title)].filter(Boolean).join(' ');
  const rpm = /\b(33|45|78)\s*(⅓|1\/3)?\s*rpm/i.exec(text);
  if (rpm) return Number(rpm[1]) as VinylSpeed;
  if (media.some((m) => /^7"/.test(m.format ?? ''))) return 45;
  return 33;
}

export function yearFromDate(date: string | undefined): number | null {
  const match = /^(\d{4})/.exec(date ?? '');
  return match ? Number(match[1]) : null;
}

export function artistCreditText(credits: MbArtistCredit[] | undefined): string {
  return (credits ?? []).map((c) => `${c.name ?? c.artist?.name ?? ''}${c.joinphrase ?? ''}`).join('');
}

/**
 * Wykonawca utworu (nazwy artystów jak na półce, a nie podpis z okładki), gdy jest inny niż artysta wydania;
 * '' = ten sam albo MB nie podaje.
 */
function trackArtistCredit(track: MbTrack, release: MbRelease): string {
  const text = (credits: MbArtistCredit[] | undefined) =>
    artistCreditText(credits?.map((c) => ({ ...c, name: c.artist?.name ?? c.name })));
  const own = text(track['artist-credit']);
  return own === text(release['artist-credit']) ? '' : own;
}

function firstLabel(release: MbRelease): string | null {
  return release['label-info']?.find((li) => li.label?.name)?.label?.name ?? null;
}

/** Pierwszy prawdziwy numer katalogowy wydania („[none]” w MB oznacza brak numeru) albo null. */
export function firstCatalogNumber(release: Pick<MbRelease, 'label-info'>): string | null {
  for (const li of release['label-info'] ?? []) {
    const value = li['catalog-number']?.trim();
    if (value && value.toLowerCase() !== '[none]') return value;
  }
  return null;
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
    catalogNumber: firstCatalogNumber(release),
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
  const format = formatFromMedia(media);
  const isVinyl = format === 'VINYL';
  const releaseGenres = topGenres(release.genres);

  return {
    mbid: release.id,
    releaseGroupMbid: release['release-group']?.id ?? null,
    source: 'MUSICBRAINZ',
    title: release.title ?? '',
    year: yearFromDate(release.date),
    label: firstLabel(release),
    barcode: release.barcode || null,
    // Pusty tekst = sprawdzone, MB nie ma danych (uzupełnianie nie pyta ponownie).
    catalogNumber: firstCatalogNumber(release) ?? '',
    country: release.country || '',
    format,
    discColor: isVinyl ? guessDiscColor(release.disambiguation) : null,
    speed: isVinyl ? guessSpeed(release) : null,
    speedGuessed: isVinyl,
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
        ...(isVinyl && sideFromNumber(t.number) ? { side: sideFromNumber(t.number) } : {}),
        position: t.position ?? ti + 1,
        title: t.title ?? '',
        lengthMs: t.length ?? null,
        artistCredit: trackArtistCredit(t, release),
      })),
    ),
  };
}
