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
  data?: { id?: number; title?: string; artist?: { id?: number; name?: string } }[];
}

interface RawTrackHit extends RawTrack {
  artist?: { id?: number; name?: string };
  album?: { id?: number; title?: string };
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
const MAX_CANDIDATES = 6;
/** Po ilu utworach płyty szukamy albumów, na których występują. */
const TRACK_PROBES = 3;
/** Najwyżej tyle utworów szukamy pojedynczo, gdy żaden album nie pasuje. */
const MAX_SINGLE_TRACKS = 30;
/** Strony dyskografii artysty (po 100 albumów). */
const DISCOGRAPHY_PAGES = 3;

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

async function search<T>(kind: 'album' | 'track' | 'artist', q: string, limit: number, get: GetJson): Promise<T[]> {
  const res = (await get(`${BASE_URL}/search/${kind}?q=${encodeURIComponent(q)}&limit=${limit}`)) as { data?: T[] };
  return res.data ?? [];
}

/** Wyniki wyszukiwania utworu, które są tym utworem: zgodny wykonawca, tytuł i (jeśli znany) czas. */
function sameTrackHits(hits: RawTrackHit[], track: ShelfTrack, artist: string): RawTrackHit[] {
  const wanted = titleKey(track.title);
  return hits.filter((h) => {
    if (!sameArtist(h.artist?.name, artist)) return false;
    if (titleKey(h.title_short || h.title || '') !== wanted) return false;
    if (track.lengthMs == null || typeof h.duration !== 'number' || h.duration <= 0) return true;
    return Math.abs(track.lengthMs / 1000 - h.duration) <= 25;
  });
}

/** Utwory do szukania: najpierw te o najdłuższych (najbardziej jednoznacznych) tytułach, bez powtórek. */
function probeTracks(tracks: ShelfTrack[], count: number): ShelfTrack[] {
  const seen = new Set<string>();
  return [...tracks]
    .filter((t) => {
      const k = titleKey(t.title);
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => titleKey(b.title).length - titleKey(a.title).length)
    .slice(0, count);
}

/** Wykonawca w Deezerze: z wyników wyszukiwania albo osobnym zapytaniem. */
async function findArtistId(artist: string, seen: { id?: number; name?: string }[], get: GetJson) {
  const exact = (list: { id?: number; name?: string }[]) =>
    list.find((a) => typeof a.id === 'number' && titleKey(a.name ?? '') === titleKey(artist))?.id;
  return exact(seen) ?? exact(await search<{ id?: number; name?: string }>('artist', artist, 5, get));
}

/**
 * Album Deezera dla płyty z półki. Kandydaci: album po kodzie kreskowym, wyszukiwanie po artyście i tytule, albumy,
 * na których Deezer ma utwory tej płyty, oraz dyskografia artysty. Wygrywa album z największą liczbą wspólnych
 * utworów (tytuł i czas); album bez dość wspólnych utworów odpada. Gdy żaden nie pasuje, zostają fragmenty
 * pojedynczych utworów znalezionych po artyście, tytule i czasie. Lepiej brak odsłuchu niż fragment innej piosenki.
 * `log` dostaje opis każdego etapu (do Logów w aplikacji). `null` – brak.
 */
export async function findDeezerAlbum(
  query: AlbumQuery,
  get: GetJson,
  log: (line: string) => void = () => {},
): Promise<DeezerAlbum | null> {
  const tracks = query.tracks ?? [];
  const total = tracks.length;
  const describe = (album: DeezerAlbum) => `${album.id} „${album.title}”`;

  const tried = new Set<number>();
  for (const code of barcodeCandidates(query.barcode)) {
    const album = await albumFrom((await get(`${BASE_URL}/album/upc:${code}`)) as RawAlbum, get);
    if (!album) {
      log(`kod ${code}: brak w Deezerze`);
      continue;
    }
    tried.add(album.id);
    const count = matchedCount(album, tracks);
    log(`kod ${code}: album ${describe(album)}, wspólne utwory ${count}/${total}`);
    if (!total || enoughMatched(count, total)) return album;
  }
  const artist = query.artist.trim();
  const title = query.title.trim();
  if (!artist || !title) return null;

  // Kandydaci z punktami: zgodny tytuł albumu i liczba utworów płyty, które Deezer ma na tym albumie.
  const wantedTitle = titleKey(title);
  const candidates = new Map<number, { titleFits: boolean; hits: number }>();
  const add = (id: number | undefined, albumTitle: string | undefined, hits = 0) => {
    if (typeof id !== 'number' || tried.has(id)) return;
    const c = candidates.get(id) ?? { titleFits: titleKey(albumTitle ?? '') === wantedTitle, hits: 0 };
    c.hits += hits;
    candidates.set(id, c);
  };

  const strict = await search<NonNullable<RawSearch['data']>[number]>(
    'album',
    `artist:"${artist}" album:"${title}"`,
    10,
    get,
  );
  for (const a of strict) if (sameArtist(a.artist?.name, artist)) add(a.id, a.title);
  // Bez listy utworów nie da się sprawdzić albumu – zostaje tylko ścisłe wyszukiwanie po tytule.
  if (!total) {
    const hit = [...candidates].find(([, c]) => c.titleFits);
    log(hit ? `album po tytule: ${hit[0]}` : 'brak albumu o tym tytule (płyta bez utworów)');
    return hit ? albumFrom((await get(`${BASE_URL}/album/${hit[0]}`)) as RawAlbum, get) : null;
  }

  // Albumy, na których są utwory tej płyty – działa niezależnie od zapisu tytułu albumu („+”, „−”, „Deluxe”…).
  const trackHits = new Map<string, RawTrackHit[]>();
  const searchTrack = async (t: ShelfTrack) => {
    const k = titleKey(t.title);
    if (!trackHits.has(k)) {
      const found = await search<RawTrackHit>('track', `artist:"${artist}" track:"${t.title}"`, 25, get);
      trackHits.set(k, found);
    }
    return sameTrackHits(trackHits.get(k) ?? [], t, artist);
  };
  for (const t of probeTracks(tracks, TRACK_PROBES)) {
    const albums = new Set<number>();
    for (const h of await searchTrack(t)) {
      if (typeof h.album?.id === 'number' && !albums.has(h.album.id)) {
        albums.add(h.album.id);
        add(h.album.id, h.album.title, 1);
      }
    }
  }

  // Dyskografia artysty: dokłada albumy o zgodnym tytule, których wyszukiwanie nie zwróciło (np. starsze).
  if (![...candidates.values()].some((c) => c.titleFits)) {
    const artistId = await findArtistId(
      artist,
      strict.map((a) => a.artist ?? {}),
      get,
    );
    for (let page = 0; artistId && page < DISCOGRAPHY_PAGES; page++) {
      const res = (await get(`${BASE_URL}/artist/${artistId}/albums?limit=100&index=${page * 100}`)) as {
        data?: { id?: number; title?: string }[];
        next?: string;
      };
      for (const a of res.data ?? []) if (titleKey(a.title ?? '') === wantedTitle) add(a.id, a.title);
      if (!res.next) break;
    }
  }

  const ranked = [...candidates]
    .sort(([, a], [, b]) => b.hits + (b.titleFits ? 10 : 0) - (a.hits + (a.titleFits ? 10 : 0)))
    .slice(0, MAX_CANDIDATES);
  log(
    `kandydaci: ${ranked.length ? ranked.map(([id, c]) => `${id} (utwory ${c.hits}${c.titleFits ? ', tytuł' : ''})`).join(', ') : 'brak'}`,
  );

  let best: { album: DeezerAlbum; count: number } | null = null;
  for (const [id, c] of ranked) {
    const album = await albumFrom((await get(`${BASE_URL}/album/${id}`)) as RawAlbum, get);
    if (!album) continue;
    const count = matchedCount(album, tracks);
    const ok = enoughMatched(count, total);
    log(`album ${describe(album)}: wspólne utwory ${count}/${total}${ok ? '' : ' – odrzucony'}`);
    if (ok && (!best || count > best.count)) best = { album, count };
    // Zgodny tytuł i komplet utworów – lepszego kandydata nie będzie.
    if (ok && c.titleFits && count === total) break;
  }
  if (best) return best.album;

  // Zapas: fragmenty pojedynczych utworów, każdy sprawdzony po wykonawcy, tytule i czasie.
  const single: DeezerTrack[] = [];
  for (const t of tracks.slice(0, MAX_SINGLE_TRACKS)) {
    const hit = (await searchTrack(t)).find((h) => h.preview);
    if (hit) single.push({ title: t.title, preview: hit.preview ?? null, durationSec: hit.duration ?? null });
  }
  log(`pojedyncze utwory: ${single.length}/${total}`);
  return single.length ? { id: 0, title, artist, tracks: single } : null;
}
