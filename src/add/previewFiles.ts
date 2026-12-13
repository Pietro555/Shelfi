import type { NewAlbum } from '@/shelf/types';

/** Pliki pobrane do podglądu wydania (okładka, zdjęcie płyty, zdjęcia artystów) rozdzielone nową linią albo null. */
export function previewFilePaths(album: NewAlbum): string | null {
  return (
    [album.coverPath, album.discImagePath, ...album.artists.map((c) => c.artist.imagePath)]
      .filter(Boolean)
      .join('\n') || null
  );
}
