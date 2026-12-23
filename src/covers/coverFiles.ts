import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { OWN_COVER_PREFIX } from '@/backup/ownCover';
import { newId } from '@/db/id';
import { appLog, errorText } from '@/log/log';
import { NetworkError, USER_AGENT } from '@/musicbrainz/client';
import { assertOnline, onlineFetch } from '@/offline/offlineMode';

export function coversDir(): Directory {
  const dir = new Directory(Paths.document, 'covers');
  if (!dir.exists) {
    dir.create({ intermediates: true });
  }
  return dir;
}

// Wikimedia (upload.wikimedia.org) odrzuca zapytania z domyślnym User-Agent biblioteki HTTP (403),
// więc każde pobranie obrazu przedstawia się jak zapytania do API.
const DOWNLOAD_HEADERS = { 'User-Agent': USER_AGENT };

/** Kod odpowiedzi z komunikatu expo-file-system („response has status: 503”); `null` = nie było odpowiedzi. */
function httpStatus(e: unknown): number | null {
  const match = /status:?\s*(\d{3})/i.exec(e instanceof Error ? e.message : String(e));
  return match ? Number(match[1]) : null;
}

/** Pobiera plik pod `target`; `null` = 404. Przeciążony serwer i brak połączenia to `NetworkError` (do ponowienia). */
async function downloadTo(url: string, target: File): Promise<string | null> {
  try {
    const file = await File.downloadFileAsync(url, target, { idempotent: true, headers: DOWNLOAD_HEADERS });
    return file.uri;
  } catch (e) {
    if (target.exists) {
      target.delete();
    }
    const status = httpStatus(e);
    if (status === 404) return null;
    appLog.warn('obrazy', `${errorText(e)} – ${url}`);
    if (status === null) throw new NetworkError(`Nie udało się pobrać obrazu (${errorText(e)})`);
    if (status >= 500 || status === 429) throw new NetworkError(`Serwer obrazów: HTTP ${status}`, true);
    throw e;
  }
}

/** Pobiera obraz (zdjęcie artysty albo płyty) do katalogu okładek pod nową nazwą. Rzuca wyjątek z przyczyną błędu. */
export async function downloadImageFile(url: string, prefix: string): Promise<string> {
  assertOnline();
  if (Platform.OS === 'web') {
    return url;
  }
  const path = await downloadTo(url, new File(coversDir(), `${prefix}-${newId()}.jpg`));
  if (!path) throw new Error('Obraz nie istnieje (HTTP 404)');
  return path;
}

/**
 * Pobiera plik okładki do katalogu aplikacji; `null` = okładki nie ma (404), inny błąd to wyjątek. Na web (tylko
 * podgląd deweloperski) zapisu plików nie ma, więc zwracamy adres zdalny.
 */
export async function downloadCoverFile(url: string, fileName: string): Promise<string | null> {
  assertOnline();
  if (Platform.OS === 'web') {
    const response = await onlineFetch(url, { method: 'HEAD' });
    return response.ok ? url : null;
  }
  return downloadTo(url, new File(coversDir(), fileName));
}

/** Kopiuje zdjęcie wybrane z aparatu/galerii do katalogu okładek; nazwa mówi skróconej kopii, że to zdjęcie użytkownika. */
export function saveCoverFromDevice(uri: string): string {
  if (Platform.OS === 'web') {
    return uri;
  }
  const source = new File(uri);
  const target = new File(coversDir(), `${OWN_COVER_PREFIX}${newId()}.jpg`);
  // W SDK 58 `copy` jest asynchroniczne – bez czekania ścieżka trafiała do bazy, zanim plik powstał.
  source.copySync(target);
  return target.uri;
}

/** Usuwa plik okładki z katalogu aplikacji (adresy zdalne i brak ścieżki są ignorowane). */
export function deleteCoverFile(path: string | null): void {
  if (!path || !path.startsWith('file:')) {
    return;
  }
  try {
    const file = new File(path);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // plik już nie istnieje – nic do zrobienia
  }
}
