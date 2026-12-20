import { USER_AGENT } from '@/musicbrainz/client';
import { onlineFetch } from '@/offline/offlineMode';

import { parseVersion } from './version';

/** Najnowsze wydanie (bez szkiców i prerelease) publicznego repo Shelfi. */
export const RELEASES_URL = 'https://api.github.com/repos/Pietro555/Shelfi/releases/latest';

const TIMEOUT_MS = 15000;

/** Wydanie z gotowym plikiem APK – tylko takie jest „dostępną aktualizacją”. */
export interface LatestRelease {
  /** `X.Y.Z` bez `v`. */
  version: string;
  /** Link `https://` do pliku APK. */
  url: string;
  /** Rozmiar APK w bajtach (z GitHuba), do sprawdzenia, czy pobrany plik jest kompletny. */
  size?: number;
}

/** Najnowsze wydanie albo wydanie jeszcze bez APK (`url: null`, CI buduje plik kilka minut po tagu). */
export type FetchedRelease = LatestRelease | { version: string; url: null };

interface ReleaseJson {
  tag_name?: unknown;
  assets?: { name?: unknown; browser_download_url?: unknown; size?: unknown }[];
}

function isApkUrl(url: unknown): url is string {
  return typeof url === 'string' && url.startsWith('https://') && /\.apk$/i.test(url);
}

/** Pyta GitHub o najnowsze wydanie; `null` przy każdym błędzie (sieć, limit, 404, zła odpowiedź). */
export async function fetchLatestRelease(fetchFn: typeof fetch = onlineFetch): Promise<FetchedRelease | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchFn(RELEASES_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': USER_AGENT,
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const body = (await res.json()) as ReleaseJson | null;
    if (!body || typeof body.tag_name !== 'string') return null;
    const parsed = parseVersion(body.tag_name);
    if (!parsed) return null;
    const version = parsed.join('.');
    const apk = (Array.isArray(body.assets) ? body.assets : []).find(
      (a) => typeof a?.name === 'string' && a.name.toLowerCase().endsWith('.apk') && isApkUrl(a.browser_download_url),
    );
    if (!apk) return { version, url: null };
    const { size } = apk;
    const url = apk.browser_download_url as string;
    return typeof size === 'number' && Number.isInteger(size) && size > 0 ? { version, url, size } : { version, url };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
