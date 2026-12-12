import type { AlbumDetails, AlbumEdit, NewAlbum } from '@/shelf/types';

import type { AlbumFormValues } from './components/AlbumForm';
import { formatTracks, parseTracks } from './parseTracks';

const orNull = (s: string) => s.trim() || null;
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
    coverPath,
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
    coverPath,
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
  };
}
