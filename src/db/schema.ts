import { relations } from 'drizzle-orm';
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const artists = sqliteTable('artists', {
  id: text('id').primaryKey(),
  mbid: text('mbid').unique(),
  name: text('name').notNull(),
  sortName: text('sort_name'),
  type: text('type'),
  country: text('country'),
  lifeSpan: text('life_span'),
  bio: text('bio'),
  bioLang: text('bio_lang'),
  bioSourceUrl: text('bio_source_url'),
  /** Lokalny plik zdjęcia artysty (z Wikipedii) albo null. */
  imagePath: text('image_path'),
  updatedAt: integer('updated_at').notNull(),
});

export const albums = sqliteTable(
  'albums',
  {
    id: text('id').primaryKey(),
    mbid: text('mbid').unique(),
    releaseGroupMbid: text('release_group_mbid'),
    source: text('source', { enum: ['MUSICBRAINZ', 'MANUAL'] }).notNull(),
    title: text('title').notNull(),
    year: integer('year'),
    label: text('label'),
    barcode: text('barcode'),
    format: text('format', { enum: ['CD', 'VINYL', 'OTHER'] })
      .notNull()
      .default('CD'),
    /** Obroty winyla (33/45/78); null = nie wiadomo, dla CD i „Inne” zawsze null. */
    speed: integer('speed'),
    /** Obroty zgadnięte z danych MusicBrainz (ekran pokazuje, że są szacowane). */
    speedGuessed: integer('speed_guessed', { mode: 'boolean' }).notNull().default(false),
    coverPath: text('cover_path'),
    /** Lokalny plik zdjęcia płyty (Cover Art Archive, typ „Medium”) albo null. */
    discImagePath: text('disc_image_path'),
    /** Kolor winylu (`DiscColor`); null = domyślny (czarny). */
    discColor: text('disc_color'),
    addedAt: integer('added_at').notNull(),
    notes: text('notes'),
    /** Gatunki (JSON: tablica nazw, maks. 3); null = nie sprawdzano, [] = brak. */
    genres: text('genres'),
    /** Bezpośrednie linki do albumu (relacje URL MusicBrainz) albo null. */
    spotifyUrl: text('spotify_url'),
    youtubeUrl: text('youtube_url'),
    /** Czas ostatniej edycji (do przypomnienia o kopii); null = bez edycji od dodania. */
    updatedAt: integer('updated_at'),
    /** Ulubiona płyta (serduszko). */
    favorite: integer('favorite', { mode: 'boolean' }).notNull().default(false),
    /** Numer katalogowy wydania; null = nie sprawdzano, '' = MusicBrainz go nie ma. */
    catalogNumber: text('catalog_number'),
    /** Kraj wydania: kod MusicBrainz (PL, XE…) albo tekst wpisany ręcznie; null/'' jak przy numerze. */
    country: text('country'),
    /** Miejsce na półce przy sortowaniu „Moja kolejność”; null = jeszcze nieustawione (stoi za ustawionymi). */
    shelfOrder: integer('shelf_order'),
    /** Kolor grzbietu z okładki (`#rrggbb`); null = nie liczono, '' = policzyć się nie dało (paleta wg artysty). */
    spineColor: text('spine_color'),
  },
  (t) => [index('albums_barcode_idx').on(t.barcode), index('albums_release_group_idx').on(t.releaseGroupMbid)],
);

export const albumArtists = sqliteTable(
  'album_artists',
  {
    albumId: text('album_id')
      .notNull()
      .references(() => albums.id, { onDelete: 'cascade' }),
    artistId: text('artist_id')
      .notNull()
      .references(() => artists.id),
    position: integer('position').notNull(),
    joinPhrase: text('join_phrase'),
  },
  (t) => [primaryKey({ columns: [t.albumId, t.position] }), index('album_artists_artist_idx').on(t.artistId)],
);

export const tracks = sqliteTable(
  'tracks',
  {
    id: text('id').primaryKey(),
    albumId: text('album_id')
      .notNull()
      .references(() => albums.id, { onDelete: 'cascade' }),
    discNo: integer('disc_no').notNull().default(1),
    /** Strona winyla (jedna litera A–Z); null = brak stron (CD, „Inne”, winyl bez danych). */
    side: text('side'),
    position: integer('position').notNull(),
    title: text('title').notNull(),
    lengthMs: integer('length_ms'),
    /** Wykonawca utworu, gdy inny niż artysta płyty (składanka); null = nie sprawdzano, '' = taki jak płyty. */
    artistCredit: text('artist_credit'),
  },
  (t) => [index('tracks_album_idx').on(t.albumId)],
);

export const albumsRelations = relations(albums, ({ many }) => ({
  albumArtists: many(albumArtists),
  tracks: many(tracks),
}));

export const albumArtistsRelations = relations(albumArtists, ({ one }) => ({
  album: one(albums, {
    fields: [albumArtists.albumId],
    references: [albums.id],
  }),
  artist: one(artists, {
    fields: [albumArtists.artistId],
    references: [artists.id],
  }),
}));

export const tracksRelations = relations(tracks, ({ one }) => ({
  album: one(albums, { fields: [tracks.albumId], references: [albums.id] }),
}));
