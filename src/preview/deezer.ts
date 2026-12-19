import { foldText } from '@/shelf/filterShelf';

/**
 * Darmowe, publiczne API Deezera (bez klucza): album po kodzie kreskowym (UPC/EAN) albo po artyście i tytule,
 * z 30-sekundowymi fragmentami utworów. Linki do fragmentów wygasają po pewnym czasie, więc nie zapisujemy ich w bazie.
 */
const BASE_URL = 'https://api.deezer.com';

export interface DeezerTrack {
  title: string;
  /** Adres fragmentu MP3 (30 s) albo `null`, gdy Deezer go nie udostępnia. */
  preview: string | null;
}

export interface DeezerAlbum {
  id: number;
  title: string;
  artist: string;
  tracks: DeezerTrack[];
}

/** Pobranie JSON-a z adresu (rzuca przy błędzie sieci). */
export type GetJson = (url: string) => Promise<unknown>;

export interface AlbumQuery {
  barcode: string | null | undefined;
  artist: string;
  title: string;
}

interface RawTrack {
  title?: string;
  title_short?: string;
  preview?: string;
}

interface RawAlbum {
  id?: number;
  title?: string;
  nb_tracks?: number;
  artist?: { name?: string };
  tracks?: { data?: RawTrack[] };
  error?: unknown;
}

interface RawSearch {
  data?: { id?: number; title?: string; artist?: { name?: string } }[];
}

/** Kody do sprawdzenia: Deezer zapisuje UPC raz w 12, raz w 13 cyfrach (z wiodącym zerem). */
export function barcodeCandidates(barcode: string | null | undefined): string[] {
  const digits = (barcode ?? '').replace(/\D/g, '');
  if (!digits) return [];
  if (digits.length === 12) return [digits, `0${digits}`];
  if (digits.length === 13 && digits.startsWith('0')) return [digits, digits.slice(1)];
  return [digits];
}

const same = (a: string | undefined, b: string) => foldText((a ?? '').trim()) === foldText(b.trim());

function mapTracks(raw: RawTrack[]): DeezerTrack[] {
  return raw.map((t) => ({ title: t.title_short || t.title || '', preview: t.preview ? t.preview : null }));
}

async function albumFrom(raw: RawAlbum, get: GetJson): Promise<DeezerAlbum | null> {
  if (raw.error || typeof raw.id !== 'number') return null;
  let tracks = raw.tracks?.data ?? [];
  // Odpowiedź albumu może nie mieć wszystkich utworów – wtedy pełna lista z osobnego zapytania.
  if ((raw.nb_tracks ?? 0) > tracks.length) {
    const more = (await get(`${BASE_URL}/album/${raw.id}/tracks?limit=100`)) as { data?: RawTrack[] };
    if (more.data?.length) tracks = more.data;
  }
  return { id: raw.id, title: raw.title ?? '', artist: raw.artist?.name ?? '', tracks: mapTracks(tracks) };
}

/** Album Deezera dla płyty z półki: najpierw po kodzie kreskowym, potem po artyście i tytule; `null` – brak. */
export async function findDeezerAlbum(query: AlbumQuery, get: GetJson): Promise<DeezerAlbum | null> {
  for (const code of barcodeCandidates(query.barcode)) {
    const album = await albumFrom((await get(`${BASE_URL}/album/upc:${code}`)) as RawAlbum, get);
    if (album) return album;
  }
  if (!query.artist.trim() || !query.title.trim()) return null;
  const q = `artist:"${query.artist}" album:"${query.title}"`;
  const search = (await get(`${BASE_URL}/search/album?q=${encodeURIComponent(q)}&limit=10`)) as RawSearch;
  const hit = (search.data ?? []).find((a) => same(a.title, query.title) && same(a.artist?.name, query.artist));
  if (!hit || typeof hit.id !== 'number') return null;
  return albumFrom((await get(`${BASE_URL}/album/${hit.id}`)) as RawAlbum, get);
}
