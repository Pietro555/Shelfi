import { normalizeBarcode } from '@/barcode/normalize';
import { countryCode, countryName } from '@/details/releaseInfo';
import type { AlbumDetails, AlbumEdit, NewAlbum, TrackInput } from '@/shelf/types';

import type { AlbumFormValues } from './components/AlbumForm';
import { formatGenres, parseGenres } from './parseGenres';
import { formatTracks, parseTracks } from './parseTracks';

const orNull = (s: string) => s.trim() || null;
/** Kod w postaci zapisywanej przez skaner (same cyfry); nietypowy (np. z MusicBrainz) zostaje, jaki jest. */
const barcodeOrNull = (s: string) => normalizeBarcode(s)?.[0] ?? orNull(s);
/** Kolor ma sens tylko dla winyli; dla CD zapisujemy null. */
const vinylColor = (v: AlbumFormValues) => (v.format === 'VINYL' ? v.discColor : null);
/** Obroty też tylko dla winyli. */
const vinylSpeed = (v: AlbumFormValues) => (v.format === 'VINYL' ? v.speed : null);
/** Utwory z pola tekstowego; strony (nagłówki „Strona A”) zostają tylko dla winyli. */
function formTracks(v: AlbumFormValues): TrackInput[] {
  const tracks = parseTracks(v.tracksText);
  return v.format === 'VINYL' ? tracks : tracks.map(({ side: _side, ...t }) => t);
}
const yearOrNull = (s: string) => (s.trim() ? Number(s.trim()) : null);

export function formToNewAlbum(v: AlbumFormValues, coverPath: string | null): NewAlbum {
  return {
    source: 'MANUAL',
    mbid: null,
    title: v.title.trim(),
    barcode: barcodeOrNull(v.barcode),
    catalogNumber: orNull(v.catalogNumber),
    country: orNull(countryCode(v.country)),
    year: yearOrNull(v.year),
    label: orNull(v.label),
    notes: orNull(v.notes),
    format: v.format,
    discColor: vinylColor(v),
    speed: vinylSpeed(v),
    coverPath,
    genres: v.genres?.trim() ? parseGenres(v.genres) : null,
    artists: [{ artist: { name: v.artistName.trim() } }],
    tracks: formTracks(v),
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
    // Szacowane obroty bez zmiany w formularzu zostają w bazie razem z uwagą „szacowane”.
    ...(v.format === 'VINYL' && v.speedGuessed ? {} : { speed: vinylSpeed(v) }),
    coverPath,
    // null = pole nietknięte przy płycie bez sprawdzonych gatunków – nie oznaczamy jej jako „brak gatunków”.
    ...(v.genres !== null ? { genres: parseGenres(v.genres) } : {}),
    // Puste pole = świadomie bez danych (''), żeby uzupełnianie nie wpisało ich z powrotem.
    catalogNumber: v.catalogNumber.trim(),
    country: countryCode(v.country),
    barcode: barcodeOrNull(v.barcode),
    tracks: formTracks(v),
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
    speed: a.speed,
    speedGuessed: a.speedGuessed,
    genres: a.genres ? formatGenres(a.genres) : null,
    catalogNumber: a.catalogNumber ?? '',
    country: countryName(a.country) ?? '',
    barcode: a.barcode ?? '',
  };
}
