import { and, eq, inArray, isNull, max, ne, notInArray } from 'drizzle-orm';

import { normalizeBarcode } from '@/barcode/normalize';
import { newId } from '@/db/id';
import { albumArtists, albums, artists, tracks } from '@/db/schema';
import type { ShelfDb } from '@/db/types';

import { compareByArtist, foldText } from './filterShelf';
import {
  DuplicateAlbumError,
  type AlbumDetails,
  type AlbumEdit,
  type ArtistInput,
  type DiscColor,
  type VinylSpeed,
  type NewAlbum,
  type ShelfItem,
} from './types';

type Tx = Parameters<Parameters<ShelfDb['transaction']>[0]>[0];

/**
 * Dodaje album wraz z artystami i utworami w jednej transakcji. Zwraca id albumu.
 * `onReplacedFile` dostaje po udanym zapisie pliki zastąpione nowymi (stare zdjęcie artysty) do usunięcia.
 */
export function addAlbum(
  db: ShelfDb,
  album: NewAlbum,
  now: number = Date.now(),
  onReplacedFile?: (path: string) => void,
): string {
  const replaced: string[] = [];
  const albumId = db.transaction((tx) => {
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
        speed: album.speed ?? null,
        speedGuessed: album.speedGuessed ?? false,
        addedAt: now,
        notes: album.notes ?? null,
        genres: album.genres == null ? null : JSON.stringify(album.genres),
        spotifyUrl: album.spotifyUrl ?? null,
        youtubeUrl: album.youtubeUrl ?? null,
        favorite: album.favorite ?? false,
        catalogNumber: album.catalogNumber ?? null,
        country: album.country ?? null,
        shelfOrder: album.shelfOrder !== undefined ? album.shelfOrder : nextShelfOrder(tx),
        spineColor: album.spineColor ?? null,
      })
      .run();

    album.artists.forEach(({ artist, joinPhrase }, position) => {
      const artistId = upsertArtist(tx, artist, now, replaced);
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
          side: track.side ?? null,
          position: track.position,
          title: track.title,
          lengthMs: track.lengthMs ?? null,
          artistCredit: track.artistCredit ?? null,
        })
        .run();
    }

    return albumId;
  });
  if (onReplacedFile) replaced.forEach(onReplacedFile);
  return albumId;
}

/** Miejsce na końcu półki, gdy kolejność jest już ustalona; inaczej `null` (nowa płyta stoi wg artysty). */
function nextShelfOrder(tx: Tx): number | null {
  const row = tx.select({ last: max(albums.shelfOrder) }).from(albums).get();
  return row?.last == null ? null : row.last + 1;
}

/** Artysta o tej samej nazwie (bez względu na wielkość liter, ogonki i spacje); z MusicBrainz ma pierwszeństwo. */
export function findArtistByName(tx: Tx, name: string): { id: string; mbid: string | null } | null {
  const key = foldText(name.trim());
  const matches = tx
    .select({ id: artists.id, mbid: artists.mbid, name: artists.name })
    .from(artists)
    .all()
    .filter((a) => foldText(a.name.trim()) === key);
  const match = matches.find((a) => a.mbid) ?? matches[0];
  return match ? { id: match.id, mbid: match.mbid } : null;
}

/**
 * Artysta z MusicBrainz – po `mbid`; nowy przejmuje ręcznego artystę o tej samej nazwie. Ręczny (bez `mbid`)
 * – po nazwie, żeby ręczne płyty nie tworzyły duplikatów. Zastąpione zdjęcie trafia do `replaced`.
 */
function upsertArtist(tx: Tx, artist: ArtistInput, now: number, replaced: string[]): string {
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
  const update = (id: string, extra: { mbid?: string } = {}) => {
    const old = tx.select({ imagePath: artists.imagePath }).from(artists).where(eq(artists.id, id)).get();
    if (old?.imagePath && values.imagePath && old.imagePath !== values.imagePath) {
      replaced.push(old.imagePath);
    }
    // Aktualizujemy tylko pola, które przyszły z wartością – brak danych nie kasuje zapisanych.
    const updates = Object.fromEntries(Object.entries({ ...values, ...extra }).filter(([, v]) => v != null));
    tx.update(artists).set(updates).where(eq(artists.id, id)).run();
    return id;
  };
  if (artist.mbid) {
    const existing = tx.select({ id: artists.id }).from(artists).where(eq(artists.mbid, artist.mbid)).get();
    if (existing) {
      return update(existing.id);
    }
    const manual = findArtistByName(tx, artist.name);
    if (manual && !manual.mbid) {
      return update(manual.id, { mbid: artist.mbid });
    }
  } else {
    const sameName = findArtistByName(tx, artist.name);
    if (sameName) {
      return sameName.id;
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
  favorite: boolean;
  shelfOrder: number | null;
  spineColor: string | null;
  albumArtists: { joinPhrase: string | null; artist: { name: string; sortName: string | null; imagePath: string | null } }[];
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
    artistSort: formatArtistCredit(
      row.albumArtists.map((aa) => ({
        name: aa.artist.sortName || aa.artist.name,
        joinPhrase: aa.joinPhrase,
      })),
    ),
    artists: row.albumArtists.map(({ artist }) => ({
      name: artist.name,
      sortName: artist.sortName,
      imagePath: artist.imagePath,
    })),
    year: row.year,
    coverPath: row.coverPath,
    format: row.format,
    addedAt: row.addedAt,
    artistImagePath: row.albumArtists[0]?.artist.imagePath ?? null,
    favorite: row.favorite,
    shelfOrder: row.shelfOrder,
    spineColor: row.spineColor,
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
          columns: { title: true, artistCredit: true },
          orderBy: (t, { asc }) => [asc(t.discNo), asc(t.position)],
        },
      },
    })
    .sync();

  const items = rows.map((row) => ({
    ...toShelfItem(row),
    genres: parseGenresColumn(row.genres),
    trackTitles: row.tracks.map((t) => t.title),
    ...(row.tracks.some((t) => t.artistCredit) ? { trackArtists: row.tracks.map((t) => t.artistCredit || null) } : {}),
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
    favorite: row.favorite,
    catalogNumber: row.catalogNumber,
    country: row.country,
    format: row.format,
    source: row.source,
    coverPath: row.coverPath,
    discImagePath: row.discImagePath,
    discColor: row.discColor as DiscColor | null,
    speed: row.speed as VinylSpeed | null,
    speedGuessed: row.speedGuessed,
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
      side: t.side,
      position: t.position,
      title: t.title,
      lengthMs: t.lengthMs,
      artistCredit: t.artistCredit,
    })),
  };
}

/**
 * Edycja albumu na półce (jedna transakcja). Zwraca zdjęcia artystów, którzy zostali bez płyt
 * (pliki kasuje wywołujący, jak przy `deleteAlbum`).
 */
export function updateAlbum(db: ShelfDb, id: string, edit: AlbumEdit, now: number = Date.now()): string[] {
  return db.transaction((tx) => {
    const album = tx.select({ source: albums.source }).from(albums).where(eq(albums.id, id)).get();
    if (!album) {
      return [];
    }
    tx.update(albums)
      .set({
        title: edit.title,
        year: edit.year,
        label: edit.label,
        notes: edit.notes,
        format: edit.format,
        // Nowa okładka – kolor grzbietu do policzenia od nowa.
        ...(edit.coverPath !== undefined ? { coverPath: edit.coverPath, spineColor: null } : {}),
        ...(edit.discColor !== undefined ? { discColor: edit.discColor } : {}),
        ...(edit.speed !== undefined ? { speed: edit.speed, speedGuessed: false } : {}),
        ...(edit.genres !== undefined ? { genres: JSON.stringify(edit.genres) } : {}),
        ...(edit.catalogNumber !== undefined ? { catalogNumber: edit.catalogNumber } : {}),
        ...(edit.country !== undefined ? { country: edit.country } : {}),
        ...(edit.barcode !== undefined ? { barcode: edit.barcode } : {}),
        updatedAt: now,
      })
      .where(eq(albums.id, id))
      .run();

    let removedImages: string[] = [];
    const artistName = edit.artistName?.trim();
    if (artistName && album.source === 'MANUAL') {
      removedImages = changeManualArtist(tx, id, artistName, now);
    }

    if (edit.tracks) {
      // Płyta z niesprawdzonymi wykonawcami utworów nadal czeka na uzupełnienie z MusicBrainz.
      const unchecked = tx
        .select({ id: tracks.id })
        .from(tracks)
        .where(and(eq(tracks.albumId, id), isNull(tracks.artistCredit)))
        .get();
      tx.delete(tracks).where(eq(tracks.albumId, id)).run();
      for (const track of edit.tracks) {
        tx.insert(tracks)
          .values({
            id: newId(),
            albumId: id,
            discNo: track.discNo ?? 1,
            side: track.side ?? null,
            position: track.position,
            title: track.title,
            lengthMs: track.lengthMs ?? null,
            artistCredit: track.artistCredit || (unchecked ? null : ''),
          })
          .run();
      }
    }
    return removedImages;
  });
}

/** Serduszko płyty (ulubiona); zmiana liczy się jako edycja (przypomnienie o kopii). */
export function setFavorite(db: ShelfDb, id: string, favorite: boolean, now: number = Date.now()): void {
  db.update(albums).set({ favorite, updatedAt: now }).where(eq(albums.id, id)).run();
}

/**
 * Zmiana artysty płyty ręcznej (tylko gdy ma jednego). Ręczni artyści są wspólni dla płyt o tej samej
 * nazwie, więc nowa nazwa przepina tylko tę płytę: do istniejącego artysty o tej nazwie albo do nowego.
 * Artysta używany wyłącznie przez tę płytę (albo zmiana samej pisowni) jest przemianowany w miejscu.
 */
function changeManualArtist(tx: Tx, albumId: string, name: string, now: number): string[] {
  const links = tx
    .select({ artistId: albumArtists.artistId })
    .from(albumArtists)
    .where(eq(albumArtists.albumId, albumId))
    .all();
  if (links.length !== 1) {
    return [];
  }
  const currentId = links[0].artistId;
  const current = tx.select({ name: artists.name }).from(artists).where(eq(artists.id, currentId)).get();
  if (!current || current.name === name) {
    return [];
  }
  const sameName = foldText(current.name.trim()) === foldText(name);
  const renameInPlace = () => {
    // Forma sortowania należy do starej nazwy; przy zmianie samej pisowni zostaje.
    tx.update(artists).set({ name, updatedAt: now, ...(sameName ? {} : { sortName: null }) }).where(eq(artists.id, currentId)).run();
    return [];
  };
  if (sameName) {
    return renameInPlace();
  }
  const target = findArtistByName(tx, name);
  const usedElsewhere = tx
    .select({ albumId: albumArtists.albumId })
    .from(albumArtists)
    .where(and(eq(albumArtists.artistId, currentId), ne(albumArtists.albumId, albumId)))
    .get();
  if (!target && !usedElsewhere) {
    return renameInPlace();
  }
  let targetId = target?.id;
  if (!targetId) {
    targetId = newId();
    tx.insert(artists).values({ id: targetId, mbid: null, name, updatedAt: now }).run();
  }
  tx.update(albumArtists)
    .set({ artistId: targetId })
    .where(and(eq(albumArtists.albumId, albumId), eq(albumArtists.artistId, currentId)))
    .run();
  if (usedElsewhere) {
    return [];
  }
  const old = tx.select({ imagePath: artists.imagePath }).from(artists).where(eq(artists.id, currentId)).get();
  tx.delete(artists).where(eq(artists.id, currentId)).run();
  return old?.imagePath ? [old.imagePath] : [];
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
