import { appLog } from '@/log/log';
import { onlineFetch } from '@/offline/offlineMode';

import { findDeezerAlbum, type AlbumQuery, type DeezerAlbum } from './deezer';
import { nativePreviewPlayer } from './nativePreviewPlayer';
import type { PreviewDeps } from './useTrackPreviews';

const TIMEOUT_MS = 10000;
/** Linki do fragmentów wygasają, więc album trzymamy w pamięci tylko przez chwilę. */
const CACHE_MS = 20 * 60 * 1000;
/** „Nie znaleziono” pamiętamy krócej – chwilowy błąd sieci nie blokuje odsłuchu na długo. */
const MISS_CACHE_MS = 2 * 60 * 1000;

async function getJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await onlineFetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const cache = new Map<string, { at: number; album: DeezerAlbum | null }>();

/** Album Deezera z pamięcią podręczną na czas sesji (krótko – linki fragmentów wygasają). */
export async function findDeezerAlbumCached(query: AlbumQuery, now = Date.now()): Promise<DeezerAlbum | null> {
  const key = `${query.barcode ?? ''}|${query.artist}|${query.title}`;
  const hit = cache.get(key);
  if (hit && now - hit.at < (hit.album ? CACHE_MS : MISS_CACHE_MS)) return hit.album;
  const album = await findDeezerAlbum(query, getJson, (line) => appLog.info('odsłuch', `„${query.title}”: ${line}`));
  // Bez dopasowania przy utworach nie ma przycisku ▶ – log mówi, czy album w ogóle się znalazł.
  appLog.info(
    'odsłuch',
    album ? `Deezer: album ${album.id} „${album.title}”` : `Deezer: brak pasującego albumu dla „${query.title}”`,
  );
  cache.set(key, { at: now, album });
  return album;
}

/** Zależności odsłuchu w aplikacji: Deezer i wspólny odtwarzacz `expo-audio`. */
export const previewDeps: PreviewDeps = { find: (q) => findDeezerAlbumCached(q), player: nativePreviewPlayer };
