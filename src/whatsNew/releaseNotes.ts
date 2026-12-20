import { USER_AGENT } from '@/musicbrainz/client';
import { onlineFetch } from '@/offline/offlineMode';
import { isNewerVersion, parseVersion } from '@/update/version';

/** Ostatnie wydania publicznego repo Shelfi (anonimowe API GitHuba, bez klucza). */
export const RELEASES_LIST_URL = 'https://api.github.com/repos/Pietro555/Shelfi/releases?per_page=20';

const TIMEOUT_MS = 15000;

export interface ReleaseNote {
  /** `X.Y.Z` bez `v`. */
  version: string;
  /** Opis wydania (Markdown). */
  body: string;
}

interface ReleaseJson {
  tag_name?: unknown;
  body?: unknown;
  draft?: unknown;
  prerelease?: unknown;
}

/**
 * Opisy wydań nowszych od `after` i nie nowszych od `upTo`, od najnowszego (bez szkiców, prerelease i pustych opisów).
 * `after: null` – tylko opis wersji `upTo`. `null` przy każdym błędzie (sieć, limit, zła odpowiedź).
 */
export async function fetchReleaseNotes(opts: {
  after: string | null;
  upTo: string;
  fetchFn?: typeof fetch;
}): Promise<ReleaseNote[] | null> {
  const { after, upTo, fetchFn = onlineFetch } = opts;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchFn(RELEASES_LIST_URL, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': USER_AGENT },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const list = (await res.json()) as ReleaseJson[] | null;
    if (!Array.isArray(list)) return null;
    const notes: ReleaseNote[] = [];
    for (const r of list) {
      if (r?.draft === true || r?.prerelease === true || typeof r?.tag_name !== 'string') continue;
      const parsed = parseVersion(r.tag_name);
      if (!parsed || typeof r.body !== 'string' || !r.body.trim()) continue;
      const version = parsed.join('.');
      const inRange =
        after === null ? version === parseVersion(upTo)?.join('.') : isNewerVersion(version, after) && !isNewerVersion(version, upTo);
      if (inRange) notes.push({ version, body: r.body });
    }
    return notes.sort((a, b) => (isNewerVersion(a.version, b.version) ? -1 : isNewerVersion(b.version, a.version) ? 1 : 0));
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
