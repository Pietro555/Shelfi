import { eq, inArray } from 'drizzle-orm';

import { albumArtists, albums, artists, tracks } from '@/db/schema';
import type { ShelfDb } from '@/db/types';

import { findArtistByName } from './repository';

/** Wiersze usuwanych płyt (całe, z każdą kolumną), wystarczające do odtworzenia ich bez zmian. */
export interface AlbumsSnapshot {
  albums: (typeof albums.$inferSelect)[];
  albumArtists: (typeof albumArtists.$inferSelect)[];
  artists: (typeof artists.$inferSelect)[];
  tracks: (typeof tracks.$inferSelect)[];
}

/** Utwory zapisujemy paczkami: 500 płyt to ok. 6000 wierszy, a pojedyncze zapisy blokowałyby ekran. */
const TRACKS_PER_INSERT = 100;

/** Zapamiętuje płyty przed usunięciem. Nieistniejące id są pomijane. */
export function snapshotAlbums(db: ShelfDb, ids: string[]): AlbumsSnapshot {
  const links = db.select().from(albumArtists).where(inArray(albumArtists.albumId, ids)).all();
  const artistIds = [...new Set(links.map((link) => link.artistId))];
  return {
    albums: db.select().from(albums).where(inArray(albums.id, ids)).all(),
    albumArtists: links,
    artists: db.select().from(artists).where(inArray(artists.id, artistIds)).all(),
    tracks: db.select().from(tracks).where(inArray(tracks.albumId, ids)).all(),
  };
}

/**
 * Przywraca płyty z tymi samymi id, datami i miejscem na półce (jedna transakcja). Płyta, która w międzyczasie
 * wróciła na półkę (to samo id albo `mbid`), jest pomijana, a artysta dodany ponownie – użyty zamiast duplikatu.
 * Zwraca liczbę przywróconych płyt.
 */
export function restoreAlbums(db: ShelfDb, snapshot: AlbumsSnapshot): number {
  return db.transaction((tx) => {
    const restored = new Set<string>();
    for (const album of snapshot.albums) {
      const byId = tx.select({ id: albums.id }).from(albums).where(eq(albums.id, album.id)).get();
      const byMbid =
        album.mbid && tx.select({ id: albums.id }).from(albums).where(eq(albums.mbid, album.mbid)).get();
      if (byId || byMbid) continue;
      tx.insert(albums).values(album).run();
      restored.add(album.id);
    }

    const links = snapshot.albumArtists.filter((link) => restored.has(link.albumId));
    const needed = new Set(links.map((link) => link.artistId));
    const artistIds = new Map<string, string>();
    for (const artist of snapshot.artists) {
      if (!needed.has(artist.id)) continue;
      const existing =
        tx.select({ id: artists.id }).from(artists).where(eq(artists.id, artist.id)).get() ??
        (artist.mbid
          ? tx.select({ id: artists.id }).from(artists).where(eq(artists.mbid, artist.mbid)).get()
          : findArtistByName(tx, artist.name));
      if (!existing) tx.insert(artists).values(artist).run();
      artistIds.set(artist.id, existing?.id ?? artist.id);
    }
    for (const link of links) {
      tx.insert(albumArtists)
        .values({ ...link, artistId: artistIds.get(link.artistId) ?? link.artistId })
        .run();
    }

    const songs = snapshot.tracks.filter((track) => restored.has(track.albumId));
    for (let i = 0; i < songs.length; i += TRACKS_PER_INSERT) {
      tx.insert(tracks)
        .values(songs.slice(i, i + TRACKS_PER_INSERT))
        .run();
    }
    return restored.size;
  });
}
