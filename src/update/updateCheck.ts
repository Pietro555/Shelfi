import type { KeyValueStore } from '@/theme/themeStorage';

import { fetchLatestRelease, type FetchedRelease, type LatestRelease } from './githubRelease';
import { isNewerVersion } from './version';

export const UPDATE_KEY = 'shelfi.updateCheck';
/** Automatyczne sprawdzanie najwyżej raz na dobę (anonimowe GitHub API: 60 zapytań/h). */
export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

export type UpdateCheckResult =
  | { status: 'available'; release: LatestRelease }
  | { status: 'none' }
  | { status: 'error' };

interface Cached {
  at: number;
  release: LatestRelease | null;
}

function readCache(store: KeyValueStore | null): Cached | null {
  if (!store) return null;
  try {
    const raw = store.getItemSync(UPDATE_KEY);
    const v = raw ? (JSON.parse(raw) as Partial<Cached> | null) : null;
    if (!v || typeof v.at !== 'number') return null;
    const r = v.release;
    // starsze wersje aplikacji zapisywały link do strony wydania, gdy nie było APK – to nie jest aktualizacja
    const release: LatestRelease | null =
      r && typeof r === 'object' && typeof r.version === 'string' && typeof r.url === 'string' && /\.apk$/i.test(r.url)
        ? typeof r.size === 'number'
          ? { version: r.version, url: r.url, size: r.size }
          : { version: r.version, url: r.url }
        : null;
    return { at: v.at, release };
  } catch {
    return null;
  }
}

function toResult(release: LatestRelease | null, currentVersion: string): UpdateCheckResult {
  return release && isNewerVersion(release.version, currentVersion)
    ? { status: 'available', release }
    : { status: 'none' };
}

/** Zapamiętane wydanie, jeśli jest nowsze od zainstalowanej wersji. */
export function loadCachedUpdate(store: KeyValueStore | null, currentVersion: string): LatestRelease | null {
  const result = toResult(readCache(store)?.release ?? null, currentVersion);
  return result.status === 'available' ? result.release : null;
}

/**
 * Sprawdza najnowsze wydanie. Bez `force` w ciągu doby od ostatniego udanego sprawdzenia używa pamięci.
 * Błąd sieci niczego nie zapisuje (następne sprawdzenie spróbuje znów). Wydanie bez pliku APK to „brak
 * aktualizacji”, też bez zapisu – następny start zapyta znów i wykryje wersję, gdy CI dołączy plik.
 */
export async function checkForUpdate(opts: {
  store: KeyValueStore | null;
  currentVersion: string;
  fetchRelease?: () => Promise<FetchedRelease | null>;
  now?: number;
  force?: boolean;
}): Promise<UpdateCheckResult> {
  const { store, currentVersion, fetchRelease = () => fetchLatestRelease(), now = Date.now(), force = false } = opts;
  const cache = readCache(store);
  if (!force && cache && now - cache.at >= 0 && now - cache.at < CHECK_INTERVAL_MS) {
    return toResult(cache.release, currentVersion);
  }
  const release = await fetchRelease().catch(() => null);
  if (!release) return { status: 'error' };
  if (release.url === null) return { status: 'none' };
  try {
    store?.setItemSync(UPDATE_KEY, JSON.stringify({ at: now, release }));
  } catch {
    // zapis się nie udał – wynik działa do końca sesji
  }
  return toResult(release, currentVersion);
}
