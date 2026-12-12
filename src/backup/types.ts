import type { AlbumFormat, AlbumSource, ArtistInput, TrackInput } from '@/shelf/types';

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
  cover: { mime: 'image/jpeg'; base64: string } | null;
  artists: { artist: BackupArtist; joinPhrase: string | null }[];
  tracks: TrackInput[];
}

/** Plik kopii zapasowej Shelfi, wersja 1: jeden JSON z danymi i obrazami w base64. */
export interface BackupV1 {
  app: 'shelfi';
  version: 1;
  exportedAt: string;
  albums: BackupAlbum[];
}
