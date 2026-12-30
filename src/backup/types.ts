import type { AlbumFormat, AlbumSource, ArtistInput, DiscColor, TrackInput, VinylSpeed } from '@/shelf/types';

/** Artysta w kopii: dane jak w bazie, a zdjęcie jako base64 zamiast ścieżki do pliku. */
export type BackupArtist = Omit<ArtistInput, 'imagePath'> & { image: string | null };

export interface BackupAlbum {
  id: string;
  mbid: string | null;
  releaseGroupMbid: string | null;
  source: AlbumSource;
  title: string;
  year: number | null;
  label: string | null;
  barcode: string | null;
  format: AlbumFormat;
  addedAt: number;
  notes: string | null;
  /** `own`: zdjęcie użytkownika przy płycie z MusicBrainz (nie da się go pobrać ponownie). */
  cover: { mime: 'image/jpeg'; base64: string; own?: true } | null;
  /** Od wersji 2; w kopii v1 brak (= null). */
  discColor?: DiscColor | null;
  /** Zdjęcie płyty, od wersji 2. */
  disc?: { mime: 'image/jpeg'; base64: string } | null;
  /** Od wersji 3 (brak = null, czyli nie sprawdzano). */
  genres?: string[] | null;
  spotifyUrl?: string | null;
  youtubeUrl?: string | null;
  /** Od wersji 4: obroty winyla i czy są szacowane (brak = null / false). */
  speed?: VinylSpeed | null;
  speedGuessed?: boolean;
  /** Od wersji 5: serduszko, numer katalogowy i kraj wydania (brak = nie ulubiona / null). */
  favorite?: boolean;
  catalogNumber?: string | null;
  country?: string | null;
  /** Od wersji 6: miejsce na półce („Moja kolejność”) i kolor grzbietu z okładki (brak = null). */
  shelfOrder?: number | null;
  spineColor?: string | null;
  artists: { artist: BackupArtist; joinPhrase: string | null }[];
  /** Od wersji 4 utwór może mieć `side` (strona winyla), od wersji 7 `artistCredit` (wykonawca; brak = nie sprawdzano). */
  tracks: TrackInput[];
}

/** Plik kopii zapasowej Shelfi: jeden JSON z danymi i obrazami w base64. Wersja 2 dodaje kolor i zdjęcie płyty,
 * wersja 3 gatunki i linki do odsłuchu, wersja 4 format „Inne”, obroty i strony winyla,
 * wersja 5 ulubione, numer katalogowy i kraj wydania, wersja 6 miejsce na półce i kolor grzbietu,
 * wersja 7 wykonawców utworów. */
export interface Backup {
  app: 'shelfi';
  version: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  exportedAt: string;
  /** `own` = skrócona kopia: tylko obrazy, których nie da się pobrać z internetu. Brak = pełna. */
  images?: 'own';
  albums: BackupAlbum[];
}
