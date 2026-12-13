import { foldText } from '@/shelf/filterShelf';

import type { OwnedAlbum } from './artistShelf';
import { compareByYearTitle, type DiscographyEntry } from './discography';

export interface ArtistRow {
  key: string;
  title: string;
  year: number | null;
  /** Płyta z półki (pierwsza, gdy jest kilka wydań) albo `null` = brakuje. */
  ownedId: string | null;
  /** Lokalna okładka posiadanej płyty albo miniatura z Cover Art Archive. */
  coverUri: string | null;
}

export interface ArtistRows {
  rows: ArtistRow[];
  /** Ile pozycji widocznej dyskografii jest na półce. */
  ownedCount: number;
  /** Liczba pozycji widocznej dyskografii; `null`, gdy dyskografii nie ma (offline, brak identyfikatora). */
  totalCount: number | null;
}

export type RowFilter = 'ALL' | 'OWNED' | 'MISSING';

const titleKey = (title: string) => foldText(title).replace(/\s+/g, ' ').trim();

export const releaseGroupCoverUrl = (id: string) => `https://coverartarchive.org/release-group/${id}/front-250`;

/**
 * Lista ekranu artysty: widoczna dyskografia (studyjne albo wszystko) z zaznaczeniem posiadanych
 * plus posiadane płyty, które do niej nie pasują. Dopasowanie po grupie wydań, a bez niej po tytule.
 */
export function buildArtistRows(
  owned: OwnedAlbum[],
  entries: DiscographyEntry[] | null,
  opts: { includeOther: boolean },
): ArtistRows {
  const all = entries ?? [];
  const byId = new Map(all.map((e) => [e.id, e]));
  const byTitle = new Map<string, DiscographyEntry>();
  for (const e of all) {
    if (!byTitle.has(titleKey(e.title))) byTitle.set(titleKey(e.title), e);
  }
  const visible = all.filter((e) => opts.includeOther || e.studio);
  const visibleIds = new Set(visible.map((e) => e.id));

  const ownerOf = new Map<string, OwnedAlbum>();
  const extra: ArtistRow[] = [];
  for (const album of owned) {
    const match =
      (album.releaseGroupMbid ? byId.get(album.releaseGroupMbid) : undefined) ?? byTitle.get(titleKey(album.title));
    if (match && visibleIds.has(match.id)) {
      if (!ownerOf.has(match.id)) ownerOf.set(match.id, album);
    } else {
      extra.push({
        key: `own:${album.id}`,
        title: album.title,
        year: album.year,
        ownedId: album.id,
        coverUri: album.coverPath,
      });
    }
  }

  const rows: ArtistRow[] = visible.map((e) => {
    const album = ownerOf.get(e.id);
    return {
      key: e.id,
      title: e.title,
      year: e.year,
      ownedId: album?.id ?? null,
      coverUri: album?.coverPath ?? releaseGroupCoverUrl(e.id),
    };
  });

  return {
    rows: [...rows, ...extra].sort(compareByYearTitle),
    ownedCount: ownerOf.size,
    totalCount: entries ? visible.length : null,
  };
}

export function filterRows(rows: ArtistRow[], filter: RowFilter): ArtistRow[] {
  if (filter === 'OWNED') return rows.filter((r) => r.ownedId !== null);
  if (filter === 'MISSING') return rows.filter((r) => r.ownedId === null);
  return rows;
}
