import { matchTracks, titleKey, type ShelfTrack } from './matchTracks';

/**
 * Darmowe, publiczne API Deezera (bez klucza): album po kodzie kreskowym (UPC/EAN) albo po artyście i tytule,
 * z 30-sekundowymi fragmentami utworów. Linki do fragmentów wygasają po pewnym czasie, więc nie zapisujemy ich w bazie.
 */
const BASE_URL = 'https://api.deezer.com';

export interface DeezerTrack {
  title: string;
  /** Adres fragmentu MP3 (30 s) albo `null`, gdy Deezer go nie udostępnia. */
  preview: string | null;
  /** Czas całego utworu w sekundach (do sprawdzenia, że to ten sam utwór). */
  durationSec: number | null;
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
  /** Utwory płyty z półki: po nich wybieramy album, gdy kod kreskowy i tytuł nie wystarczą. */
  tracks?: ShelfTrack[];
}

interface RawTrack {
  title?: string;
  title_short?: string;
  preview?: string;
  duration?: number;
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

function mapTracks(raw: RawTrack[]): DeezerTrack[] {
  return raw.map((t) => ({
    title: t.title_short || t.title || '',
    preview: t.preview ? t.preview : null,
    durationSec: typeof t.duration === 'number' && t.duration > 0 ? t.duration : null,
  }));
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

/** Ile albumów-kandydatów pobieramy, żeby porównać listy utworów (każdy to 1–2 zapytania). */
const MAX_CANDIDATES = 4;

/** Ile utworów płyty z półki ma fragment w albumie Deezera (dopasowanie po tytule i czasie). */
function matchedCount(album: DeezerAlbum, tracks: ShelfTrack[]): number {
  return matchTracks(tracks, album.tracks).filter(Boolean).length;
}

/** Album pasuje, gdy wspólnych utworów jest dość: co najmniej połowa płyty albo 3 (krótsze płyty – wszystkie). */
function enoughMatched(count: number, total: number): boolean {
  return count > 0 && (count >= Math.min(3, total) || count * 2 >= total);
}

function sameArtist(found: string | undefined, wanted: string): boolean {
  const a = titleKey(found ?? '');
  const b = titleKey(wanted);
  return !!a && !!b && (a === b || a.includes(b) || b.includes(a));
}

async function searchAlbums(q: string, limit: number, get: GetJson): Promise<NonNullable<RawSearch['data']>> {
  const res = (await get(`${BASE_URL}/search/album?q=${encodeURIComponent(q)}&limit=${limit}`)) as RawSearch;
  return res.data ?? [];
}

/**
 * Album Deezera dla płyty z półki: najpierw po kodzie kreskowym, potem wyszukiwaniem (ścisłym, luźnym i wśród albumów
 * artysty). Gdy znamy utwory płyty, wygrywa album z największą liczbą wspólnych utworów, a album bez dość wspólnych
 * utworów odpada – lepiej brak odsłuchu niż fragmenty innych piosenek. `null` – brak.
 */
export async function findDeezerAlbum(query: AlbumQuery, get: GetJson): Promise<DeezerAlbum | null> {
  const tracks = query.tracks ?? [];
  const fits = (album: DeezerAlbum) => !tracks.length || enoughMatched(matchedCount(album, tracks), tracks.length);

  const tried = new Set<number>();
  for (const code of barcodeCandidates(query.barcode)) {
    const album = await albumFrom((await get(`${BASE_URL}/album/upc:${code}`)) as RawAlbum, get);
    if (!album) continue;
    tried.add(album.id);
    if (fits(album)) return album;
  }
  const artist = query.artist.trim();
  const title = query.title.trim();
  if (!artist || !title) return null;

  // Kandydaci: wykonawca musi się zgadzać; najpierw zgodny tytuł (bez dopisków typu „Deluxe”), potem reszta.
  const wantedTitle = titleKey(title);
  const candidates: { id: number; titleFits: boolean }[] = [];
  const consider = (list: NonNullable<RawSearch['data']>) => {
    for (const a of list) {
      if (typeof a.id !== 'number' || tried.has(a.id) || !sameArtist(a.artist?.name, artist)) continue;
      if (candidates.some((c) => c.id === a.id)) continue;
      candidates.push({ id: a.id, titleFits: titleKey(a.title ?? '') === wantedTitle });
    }
  };
  consider(await searchAlbums(`artist:"${artist}" album:"${title}"`, 10, get));
  // Bez listy utworów nie da się sprawdzić albumu – zostaje tylko ścisłe wyszukiwanie po tytule.
  if (!tracks.length) {
    const hit = candidates.find((c) => c.titleFits);
    return hit ? albumFrom((await get(`${BASE_URL}/album/${hit.id}`)) as RawAlbum, get) : null;
  }
  if (!candidates.some((c) => c.titleFits)) consider(await searchAlbums(`${artist} ${title}`, 10, get));
  if (!candidates.some((c) => c.titleFits)) consider(await searchAlbums(`artist:"${artist}"`, 25, get));
  candidates.sort((a, b) => Number(b.titleFits) - Number(a.titleFits));

  let best: { album: DeezerAlbum; count: number; titleFits: boolean } | null = null;
  for (const c of candidates.slice(0, MAX_CANDIDATES)) {
    const album = await albumFrom((await get(`${BASE_URL}/album/${c.id}`)) as RawAlbum, get);
    if (!album) continue;
    const count = matchedCount(album, tracks);
    if (!enoughMatched(count, tracks.length)) continue;
    if (!best || count > best.count) best = { album, count, titleFits: c.titleFits };
    // Zgodny tytuł i komplet utworów – lepszego kandydata nie będzie.
    if (c.titleFits && count === tracks.length) break;
  }
  return best?.album ?? null;
}
