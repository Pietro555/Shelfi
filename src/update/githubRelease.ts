import { USER_AGENT } from '@/musicbrainz/client';

import { parseVersion } from './version';

/** Najnowsze wydanie (bez szkiców i prerelease) publicznego repo Shelfi. */
export const RELEASES_URL = 'https://api.github.com/repos/Pietro555/Shelfi/releases/latest';

const TIMEOUT_MS = 15000;

export interface LatestRelease {
  /** `X.Y.Z` bez `v`. */
  version: string;
  /** Plik APK, a gdy go brak – strona wydania. */
  url: string;
}

interface ReleaseJson {
  tag_name?: unknown;
  html_url?: unknown;
  assets?: { name?: unknown; browser_download_url?: unknown }[];
}

/** Pyta GitHub o najnowsze wydanie; `null` przy każdym błędzie (sieć, limit, 404, zła odpowiedź). */
export async function fetchLatestRelease(fetchFn: typeof fetch = fetch): Promise<LatestRelease | null> {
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
    const apk = (Array.isArray(body.assets) ? body.assets : []).find(
      (a) => typeof a?.name === 'string' && a.name.toLowerCase().endsWith('.apk') && typeof a.browser_download_url === 'string',
    );
    const url = apk ? (apk.browser_download_url as string) : body.html_url;
    if (typeof url !== 'string' || !url.startsWith('https://')) return null;
    return { version: parsed.join('.'), url };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
