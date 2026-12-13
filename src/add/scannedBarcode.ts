import type { NewAlbum } from '@/shelf/types';

/**
 * Kod zeskanowany, którego nie było w MusicBrainz, zapisany przy wydaniu wybranym z wyszukiwania po tytule.
 * Dzięki temu kolejny skan tej płyty od razu pokaże, że jest już na półce. Własny kod wydania ma pierwszeństwo.
 */
export function withScannedBarcode(album: NewAlbum, scanned: string | undefined): NewAlbum {
  if (!scanned || album.barcode) return album;
  return { ...album, barcode: scanned };
}
