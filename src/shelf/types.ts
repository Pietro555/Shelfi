export type AlbumFormat = 'CD' | 'VINYL' | 'OTHER';
/** Obroty winyla (obr./min). */
export type VinylSpeed = 33 | 45 | 78;
export type AlbumSource = 'MUSICBRAINZ' | 'MANUAL';

/** Kolor płyty winylowej (lista i nazwy w `@/disc/discColors`). */
export type DiscColor =
  'black' | 'white' | 'red' | 'blue' | 'green' | 'yellow' | 'orange' | 'purple' | 'pink' | 'clear' | 'marbled';

export interface ArtistInput {
  mbid?: string | null;
  name: string;
  sortName?: string | null;
  type?: string | null;
  country?: string | null;
  lifeSpan?: string | null;
  bio?: string | null;
  bioLang?: string | null;
  bioSourceUrl?: string | null;
  /** Lokalny plik zdjęcia artysty. */
  imagePath?: string | null;
}

export interface TrackInput {
  discNo?: number;
  /** Strona winyla (litera A–Z); brak = bez stron. */
  side?: string | null;
  position: number;
  title: string;
  lengthMs?: number | null;
  /** Wykonawca, gdy inny niż artysta płyty; null/brak = nie sprawdzano, '' = taki jak artysta płyty. */
  artistCredit?: string | null;
}

export interface NewAlbum {
  /** Własne id (import z kopii zachowuje oryginalne); domyślnie nowe UUID. */
  id?: string;
  mbid?: string | null;
  releaseGroupMbid?: string | null;
  source: AlbumSource;
  title: string;
  year?: number | null;
  label?: string | null;
  barcode?: string | null;
  format?: AlbumFormat;
  coverPath?: string | null;
  discImagePath?: string | null;
  discColor?: DiscColor | null;
  /** Obroty winyla; brak/null = nie wiadomo. */
  speed?: VinylSpeed | null;
  /** Obroty zgadnięte (np. z formatu nośnika MusicBrainz), a nie wybrane. */
  speedGuessed?: boolean;
  notes?: string | null;
  /** Gatunki (maks. 3); null/brak = nie sprawdzano, [] = brak gatunków. */
  genres?: string[] | null;
  spotifyUrl?: string | null;
  youtubeUrl?: string | null;
  /** Ulubiona płyta (serduszko); brak = nie. */
  favorite?: boolean;
  /** Numer katalogowy; null/brak = nie sprawdzano, '' = sprawdzone, brak w MusicBrainz. */
  catalogNumber?: string | null;
  /** Kraj wydania (kod MusicBrainz albo tekst); null/'' jak przy numerze katalogowym. */
  country?: string | null;
  /** Miejsce na półce; brak = na końcu (gdy kolejność jest już ustalona), null = nieustawione. */
  shelfOrder?: number | null;
  /** Kolor grzbietu z okładki; brak/null = do policzenia. */
  spineColor?: string | null;
  /** Kolejność w tablicy = kolejność w opisie albumu. */
  artists: { artist: ArtistInput; joinPhrase?: string | null }[];
  tracks: TrackInput[];
}

export interface ShelfArtist {
  name: string;
  /** Forma sortowania z MusicBrainz („Young, Neil”); brak u artystów dodanych ręcznie. */
  sortName?: string | null;
  imagePath: string | null;
}

export interface ShelfItem {
  id: string;
  title: string;
  artistCredit: string;
  year: number | null;
  coverPath: string | null;
  format: AlbumFormat;
  addedAt: number;
  /** `artistCredit` w formie sortowania z MusicBrainz („Beatles, The”, „Young, Neil”); brak = jak `artistCredit`. */
  artistSort?: string;
  /** Artyści płyty osobno (widok „Artyści”: płyta wspólna jest u każdego); brak = jeden, `artistCredit`. */
  artists?: ShelfArtist[];
  /** Zdjęcie pierwszego artysty. */
  artistImagePath: string | null;
  /** Gatunki (filtr półki); brak/null = nie sprawdzano. */
  genres?: string[] | null;
  /** Tytuły utworów w kolejności płyty (szukanie po utworze). */
  trackTitles?: string[];
  /** Wykonawcy utworów, równolegle do `trackTitles` (null = artysta płyty); brak = żaden utwór nie ma własnego. */
  trackArtists?: (string | null)[];
  /** Ulubiona płyta (filtr półki); brak = nie. */
  favorite?: boolean;
  /** Miejsce przy sortowaniu „Moja kolejność”; brak/null = nieustawione. */
  shelfOrder?: number | null;
  /** Kolor grzbietu z okładki (`#rrggbb`); brak/null = nie liczono, '' = nie dało się policzyć. */
  spineColor?: string | null;
}

export interface AlbumDetails extends ShelfItem {
  mbid: string | null;
  discImagePath: string | null;
  discColor: DiscColor | null;
  speed: VinylSpeed | null;
  speedGuessed: boolean;
  label: string | null;
  barcode: string | null;
  favorite: boolean;
  catalogNumber: string | null;
  country: string | null;
  source: AlbumSource;
  notes: string | null;
  genres: string[] | null;
  spotifyUrl: string | null;
  youtubeUrl: string | null;
  updatedAt: number | null;
  artists: {
    id: string;
    mbid: string | null;
    name: string;
    bio: string | null;
    bioLang: string | null;
    bioSourceUrl: string | null;
    imagePath: string | null;
    joinPhrase: string | null;
  }[];
  tracks: {
    discNo: number;
    side: string | null;
    position: number;
    title: string;
    lengthMs: number | null;
    /** Jak w `TrackInput`. */
    artistCredit?: string | null;
  }[];
}

export interface AlbumEdit {
  title: string;
  /** Tylko dla albumów `MANUAL` – zmienia nazwę jedynego artysty albumu. */
  artistName?: string;
  year: number | null;
  label: string | null;
  notes: string | null;
  format: AlbumFormat;
  /** Podane (także `null`) – zastępuje okładkę; pominięte – bez zmian. */
  coverPath?: string | null;
  /** Podane (także `null`) – zastępuje kolor płyty; pominięte – bez zmian. */
  discColor?: DiscColor | null;
  /** Podane (także `null`) – zastępuje obroty i kasuje flagę „szacowane”; pominięte – bez zmian. */
  speed?: VinylSpeed | null;
  /** Podane (także `[]`) – zastępuje gatunki; pominięte – bez zmian. */
  genres?: string[];
  /** Podane – zastępuje wszystkie utwory; pominięte – bez zmian. */
  tracks?: TrackInput[];
  /** Podane (także `null`) – zastępuje numer katalogowy; pominięte – bez zmian. */
  catalogNumber?: string | null;
  /** Podane (także `null`) – zastępuje kraj wydania; pominięte – bez zmian. */
  country?: string | null;
  /** Podane (także `null`) – zastępuje kod kreskowy; pominięte – bez zmian. */
  barcode?: string | null;
}

export class DuplicateAlbumError extends Error {
  constructor(public readonly existingId: string) {
    super('Album jest już na półce');
    this.name = 'DuplicateAlbumError';
  }
}
