import { and, eq, inArray, notInArray } from 'drizzle-orm';

import { normalizeBarcode } from '@/barcode/normalize';
import { newId } from '@/db/id';
import { albumArtists, albums, artists, tracks } from '@/db/schema';
import type { ShelfDb } from '@/db/types';

import { compareByArtist } from './filterShelf';
import {
  DuplicateAlbumError,
  type AlbumDetails,
  type AlbumEdit,
  type ArtistInput,
  type DiscColor,
  type NewAlbum,
  type ShelfItem,
} from './types';

type Tx = Parameters<Parameters<ShelfDb['transaction']>[0]>[0];

/** Dodaje album wraz z artystami i utworami w jednej transakcji. Zwraca id albumu. */
export function addAlbum(db: ShelfDb, album: NewAlbum, now: number = Date.now()): string {
  return db.transaction((tx) => {
    if (album.mbid) {
      const existing = tx.select({ id: albums.id }).from(albums).where(eq(albums.mbid, album.mbid)).get();
      if (existing) {
        throw new DuplicateAlbumError(existing.id);
      }
    }

    const albumId = album.id ?? newId();
    tx.insert(albums)
      .values({
        id: albumId,
        mbid: album.mbid ?? null,
        releaseGroupMbid: album.releaseGroupMbid ?? null,
        source: album.source,
        title: album.title,
        year: album.year ?? null,
        label: album.label ?? null,
        barcode: album.barcode ?? null,
        format: album.format ?? 'CD',
        coverPath: album.coverPath ?? null,
        discImagePath: album.discImagePath ?? null,
        discColor: album.discColor ?? null,
        addedAt: now,
        notes: album.notes ?? null,
        genres: album.genres == null ? null : JSON.stringify(album.genres),
        spotifyUrl: album.spotifyUrl ?? null,
        youtubeUrl: album.youtubeUrl ?? null,
      })
      .run();

    album.artists.forEach(({ artist, joinPhrase }, position) => {
      const artistId = upsertArtist(tx, artist, now);
      tx.insert(albumArtists)
        .values({ albumId, artistId, position, joinPhrase: joinPhrase ?? null })
        .run();
    });

    for (const track of album.tracks) {
      tx.insert(tracks)
        .values({
          id: newId(),
          albumId,
          discNo: track.discNo ?? 1,
          position: track.position,
          title: track.title,
          lengthMs: track.lengthMs ?? null,
        })
        .run();
    }

    return albumId;
  });
}

function upsertArtist(tx: Tx, artist: ArtistInput, now: number): string {
  const values = {
    name: artist.name,
    sortName: artist.sortName ?? null,
    type: artist.type ?? null,
    country: artist.country ?? null,
    lifeSpan: artist.lifeSpan ?? null,
    bio: artist.bio ?? null,
    bioLang: artist.bioLang ?? null,
    bioSourceUrl: artist.bioSourceUrl ?? null,
    imagePath: artist.imagePath ?? null,
    updatedAt: now,
  };
  if (artist.mbid) {
    const existing = tx.select({ id: artists.id }).from(artists).where(eq(artists.mbid, artist.mbid)).get();
    if (existing) {
      // Aktualizujemy tylko pola, które przyszły z wartością – brak danych nie kasuje zapisanych.
      const updates = Object.fromEntries(Object.entries(values).filter(([, v]) => v != null));
      tx.update(artists).set(updates).where(eq(artists.id, existing.id)).run();
      return existing.id;
    }
  }
  const id = newId();
  tx.insert(artists)
    .values({ id, mbid: artist.mbid ?? null, ...values })
    .run();
  return id;
}

/** Wiersz albumu z artystami → pozycja półki. */
function toShelfItem(row: {
  id: string;
  title: string;
  year: number | null;
  coverPath: string | null;
  format: ShelfItem['format'];
  addedAt: number;
  albumArtists: { joinPhrase: string | null; artist: { name: string; imagePath: string | null } }[];
}): ShelfItem {
  return {
    id: row.id,
    title: row.title,
    artistCredit: formatArtistCredit(
      row.albumArtists.map((aa) => ({
        name: aa.artist.name,
        joinPhrase: aa.joinPhrase,
      })),
    ),
    year: row.year,
    coverPath: row.coverPath,
    format: row.format,
    addedAt: row.addedAt,
    artistImagePath: row.albumArtists[0]?.artist.imagePath ?? null,
  };
}

/** Wszystkie albumy na półce (z gatunkami i tytułami utworów), posortowane po artyście, roku i tytule. */
export function listShelf(db: ShelfDb): ShelfItem[] {
  const rows = db.query.albums
    .findMany({
      with: {
        albumArtists: {
          with: { artist: true },
          orderBy: (aa, { asc }) => [asc(aa.position)],
        },
        tracks: {
          columns: { title: true },
          orderBy: (t, { asc }) => [asc(t.discNo), asc(t.position)],
        },
      },
    })
    .sync();

  const items = rows.map((row) => ({
    ...toShelfItem(row),
    genres: parseGenresColumn(row.genres),
    trackTitles: row.tracks.map((t) => t.title),
  }));

  return items.sort(compareByArtist);
}

/** Płyta z półki o tym kodzie kreskowym (UPC-A i EAN-13 z wiodącym zerem traktowane jako jeden kod) albo `null`. */
export function findAlbumByBarcode(db: ShelfDb, raw: string): ShelfItem | null {
  const variants = normalizeBarcode(raw.trim());
  if (!variants) {
    return null;
  }
  const row = db.query.albums
    .findFirst({
      where: inArray(albums.barcode, variants),
      orderBy: (a, { asc }) => [asc(a.addedAt)],
      with: {
        albumArtists: {
          with: { artist: true },
          orderBy: (aa, { asc }) => [asc(aa.position)],
        },
      },
    })
    .sync();
  return row ? toShelfItem(row) : null;
}

/** Kolumna `genres` (JSON) → lista; uszkodzona wartość = nie sprawdzano. */
export function parseGenresColumn(value: string | null): string[] | null {
  if (value == null) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((g): g is string => typeof g === 'string') : null;
  } catch {
    return null;
  }
}

/** Szczegóły albumu z artystami i utworami albo `null`, gdy go nie ma. */
export function getAlbum(db: ShelfDb, id: string): AlbumDetails | null {
  const row = db.query.albums
    .findFirst({
      where: eq(albums.id, id),
      with: {
        albumArtists: {
          with: { artist: true },
          orderBy: (aa, { asc }) => [asc(aa.position)],
        },
        tracks: { orderBy: (t, { asc }) => [asc(t.discNo), asc(t.position)] },
      },
    })
    .sync();
  if (!row) {
    return null;
  }

  const credits = row.albumArtists.map((aa) => ({
    name: aa.artist.name,
    joinPhrase: aa.joinPhrase,
  }));
  return {
    id: row.id,
    mbid: row.mbid,
    title: row.title,
    artistCredit: formatArtistCredit(credits),
    year: row.year,
    label: row.label,
    barcode: row.barcode,
    format: row.format,
    source: row.source,
    coverPath: row.coverPath,
    discImagePath: row.discImagePath,
    discColor: row.discColor as DiscColor | null,
    notes: row.notes,
    genres: parseGenresColumn(row.genres),
    spotifyUrl: row.spotifyUrl,
    youtubeUrl: row.youtubeUrl,
    updatedAt: row.updatedAt,
    addedAt: row.addedAt,
    artistImagePath: row.albumArtists[0]?.artist.imagePath ?? null,
    artists: row.albumArtists.map((aa) => ({
      id: aa.artist.id,
      mbid: aa.artist.mbid,
      name: aa.artist.name,
      bio: aa.artist.bio,
      bioLang: aa.artist.bioLang,
      bioSourceUrl: aa.artist.bioSourceUrl,
      imagePath: aa.artist.imagePath,
      joinPhrase: aa.joinPhrase,
    })),
    tracks: row.tracks.map((t) => ({
      discNo: t.discNo,
      position: t.position,
      title: t.title,
      lengthMs: t.lengthMs,
    })),
  };
}

/** Edycja albumu na półce (jedna transakcja). */
export function updateAlbum(db: ShelfDb, id: string, edit: AlbumEdit, now: number = Date.now()): void {
  db.transaction((tx) => {
    const album = tx.select({ source: albums.source }).from(albums).where(eq(albums.id, id)).get();
    if (!album) {
      return;
    }
    tx.update(albums)
      .set({
        title: edit.title,
        year: edit.year,
        label: edit.label,
        notes: edit.notes,
        format: edit.format,
        ...(edit.coverPath !== undefined ? { coverPath: edit.coverPath } : {}),
        ...(edit.discColor !== undefined ? { discColor: edit.discColor } : {}),
        ...(edit.genres !== undefined ? { genres: JSON.stringify(edit.genres) } : {}),
        updatedAt: now,
      })
      .where(eq(albums.id, id))
      .run();

    if (edit.artistName && album.source === 'MANUAL') {
      const links = tx
        .select({ artistId: albumArtists.artistId })
        .from(albumArtists)
        .where(eq(albumArtists.albumId, id))
        .all();
      if (links.length === 1) {
        tx.update(artists)
          .set({ name: edit.artistName, updatedAt: Date.now() })
          .where(eq(artists.id, links[0].artistId))
          .run();
      }
    }

    if (edit.tracks) {
      tx.delete(tracks).where(eq(tracks.albumId, id)).run();
      for (const track of edit.tracks) {
        tx.insert(tracks)
          .values({
            id: newId(),
            albumId: id,
            discNo: track.discNo ?? 1,
            position: track.position,
            title: track.title,
            lengthMs: track.lengthMs ?? null,
          })
          .run();
      }
    }
  });
}

/** Usuwa album i osieroconych artystów. Zwraca ścieżki zdjęć usuniętych artystów (pliki kasuje wywołujący). */
export function deleteAlbum(db: ShelfDb, id: string): string[] {
  return db.transaction((tx) => {
    const artistIds = tx
      .select({ id: albumArtists.artistId })
      .from(albumArtists)
      .where(eq(albumArtists.albumId, id))
      .all()
      .map((r) => r.id);

    tx.delete(albums).where(eq(albums.id, id)).run();

    if (artistIds.length === 0) {
      return [];
    }
    const stillUsed = tx.select({ id: albumArtists.artistId }).from(albumArtists);
    const orphaned = and(inArray(artists.id, artistIds), notInArray(artists.id, stillUsed));
    const images = tx
      .select({ imagePath: artists.imagePath })
      .from(artists)
      .where(orphaned)
      .all()
      .map((r) => r.imagePath)
      .filter((p): p is string => p !== null);
    tx.delete(artists).where(orphaned).run();
    return images;
  });
}

function formatArtistCredit(credits: { name: string; joinPhrase: string | null }[]): string {
  return credits.map((c, i) => (i < credits.length - 1 ? c.name + (c.joinPhrase ?? ', ') : c.name)).join('');
}
