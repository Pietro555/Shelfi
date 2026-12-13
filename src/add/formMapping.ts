import type { AlbumDetails, AlbumEdit, NewAlbum } from '@/shelf/types';

import type { AlbumFormValues } from './components/AlbumForm';
import { formatGenres, parseGenres } from './parseGenres';
import { formatTracks, parseTracks } from './parseTracks';

const orNull = (s: string) => s.trim() || null;
/** Kolor ma sens tylko dla winyli; dla CD zapisujemy null. */
const vinylColor = (v: AlbumFormValues) => (v.format === 'VINYL' ? v.discColor : null);
const yearOrNull = (s: string) => (s.trim() ? Number(s.trim()) : null);

export function formToNewAlbum(v: AlbumFormValues, coverPath: string | null, barcode: string | null = null): NewAlbum {
  return {
    source: 'MANUAL',
    mbid: null,
    title: v.title.trim(),
    barcode,
    year: yearOrNull(v.year),
    label: orNull(v.label),
    notes: orNull(v.notes),
    format: v.format,
    discColor: vinylColor(v),
    coverPath,
    genres: v.genres?.trim() ? parseGenres(v.genres) : null,
    artists: [{ artist: { name: v.artistName.trim() } }],
    tracks: parseTracks(v.tracksText),
  };
}

export function formToEdit(v: AlbumFormValues, coverPath: string | null): AlbumEdit {
  return {
    title: v.title.trim(),
    artistName: v.artistName.trim(),
    year: yearOrNull(v.year),
    label: orNull(v.label),
    notes: orNull(v.notes),
    format: v.format,
    discColor: vinylColor(v),
    coverPath,
    // null = pole nietknięte przy płycie bez sprawdzonych gatunków – nie oznaczamy jej jako „brak gatunków”.
    ...(v.genres !== null ? { genres: parseGenres(v.genres) } : {}),
    tracks: parseTracks(v.tracksText),
  };
}

export function albumToForm(a: AlbumDetails): AlbumFormValues {
  return {
    title: a.title,
    artistName: a.artistCredit,
    year: a.year != null ? String(a.year) : '',
    label: a.label ?? '',
    format: a.format,
    tracksText: formatTracks(a.tracks),
    notes: a.notes ?? '',
    coverUri: a.coverPath,
    discColor: a.discColor,
    genres: a.genres ? formatGenres(a.genres) : null,
  };
}
