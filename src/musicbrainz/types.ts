/** Fragmenty odpowiedzi JSON MusicBrainz (ws/2), których używamy. Pola opcjonalne – API ich nie gwarantuje. */
export interface MbArtistCredit {
  name?: string;
  joinphrase?: string;
  artist?: {
    id?: string;
    name?: string;
    'sort-name'?: string;
    type?: string | null;
    country?: string | null;
  };
}

export interface MbTrack {
  position?: number;
  /** Numer z okładki, np. „3” na CD albo „A1” na winylu. */
  number?: string;
  title?: string;
  length?: number | null;
  /** Wykonawca utworu (na składankach inny niż artysta wydania). */
  'artist-credit'?: MbArtistCredit[];
}

export interface MbMedium {
  position?: number;
  title?: string;
  format?: string | null;
  'track-count'?: number;
  tracks?: MbTrack[];
}

export interface MbGenre {
  name?: string;
  count?: number;
}

export interface MbRelation {
  type?: string;
  url?: { resource?: string };
}

export interface MbRelease {
  id: string;
  score?: number;
  title?: string;
  /** Krótki opis wydania (np. „red vinyl”, „remaster”). */
  disambiguation?: string;
  date?: string;
  country?: string | null;
  barcode?: string | null;
  'artist-credit'?: MbArtistCredit[];
  'release-group'?: { id?: string };
  'label-info'?: { 'catalog-number'?: string | null; label?: { name?: string } | null }[];
  media?: MbMedium[];
  'track-count'?: number;
  genres?: MbGenre[];
  relations?: MbRelation[];
}

export interface ReleaseCandidate {
  mbid: string;
  releaseGroupMbid: string | null;
  title: string;
  artistCredit: string;
  year: number | null;
  country: string | null;
  label: string | null;
  /** Numer katalogowy (pierwszy z wytwórni); brak/null = nie ma. */
  catalogNumber?: string | null;
  barcode: string | null;
  formats: string[];
  trackCount: number;
  thumbnailUrl: string;
}
