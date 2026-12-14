import { and, asc, eq, isNotNull, ne, or } from 'drizzle-orm';

import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { FORMAT_LABEL } from '@/shelf/albumMeta';
import type { AlbumFormat } from '@/shelf/types';

export interface OwnedEdition {
  id: string;
  format: AlbumFormat;
  year: number | null;
}

export interface SameAlbum {
  /** To samo wydanie (ten sam identyfikator MusicBrainz) już na półce. */
  exact: OwnedEdition | null;
  /** Inne wydania tego samego albumu (ta sama grupa wydań), po roku. */
  editions: OwnedEdition[];
}

/** Czy album z MusicBrainz już jest na półce: to samo wydanie albo inne wydanie z tej samej grupy wydań. */
export function findSameAlbum(
  db: ShelfDb,
  release: { mbid?: string | null; releaseGroupMbid?: string | null },
): SameAlbum {
  const mbid = release.mbid ?? null;
  const group = release.releaseGroupMbid ?? null;
  const conditions = [
    mbid ? eq(albums.mbid, mbid) : undefined,
    group ? eq(albums.releaseGroupMbid, group) : undefined,
  ].filter((c) => c !== undefined);
  if (conditions.length === 0) return { exact: null, editions: [] };
  const rows = db
    .select({ id: albums.id, mbid: albums.mbid, format: albums.format, year: albums.year })
    .from(albums)
    .where(or(...conditions))
    .orderBy(asc(albums.year), asc(albums.addedAt))
    .all();
  const exactRow = mbid ? rows.find((r) => r.mbid === mbid) : undefined;
  const edition = (r: (typeof rows)[number]): OwnedEdition => ({ id: r.id, format: r.format, year: r.year });
  return {
    exact: exactRow ? edition(exactRow) : null,
    editions: rows.filter((r) => r !== exactRow).map(edition),
  };
}

/** „CD (2004), Winyl, Inne (1999)”. */
export function sameAlbumLabel(editions: OwnedEdition[]): string {
  return editions.map((e) => FORMAT_LABEL[e.format] + (e.year !== null ? ` (${e.year})` : '')).join(', ');
}

/** Grupy wydań płyt z półki (znaczek „Masz ten album” na liście wyników). */
export function ownedReleaseGroups(db: ShelfDb): Set<string> {
  const rows = db
    .selectDistinct({ group: albums.releaseGroupMbid })
    .from(albums)
    .where(and(isNotNull(albums.releaseGroupMbid), ne(albums.releaseGroupMbid, '')))
    .all();
  return new Set(rows.map((r) => r.group!));
}
