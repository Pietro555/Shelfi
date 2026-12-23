import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { OWN_COVER_PREFIX } from '@/backup/ownCover';
import { newId } from '@/db/id';
import { USER_AGENT } from '@/musicbrainz/client';
import { assertOnline, isOfflineMode, onlineFetch } from '@/offline/offlineMode';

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

/** Pobiera obraz (zdjęcie artysty) do katalogu okładek pod nową nazwą. Rzuca wyjątek z przyczyną błędu. */
export async function downloadImageFile(url: string, prefix: string): Promise<string> {
  assertOnline();
  if (Platform.OS === 'web') {
    return url;
  }
  const target = new File(coversDir(), `${prefix}-${newId()}.jpg`);
  try {
    const file = await File.downloadFileAsync(url, target, { idempotent: true, headers: DOWNLOAD_HEADERS });
    return file.uri;
  } catch (e) {
    if (target.exists) {
      target.delete();
    }
    throw e;
  }
}

/**
 * Pobiera plik okładki do katalogu aplikacji. Na web (tylko podgląd deweloperski) zapisu plików nie ma,
 * więc zwracamy adres zdalny.
 */
export async function downloadCoverFile(url: string, fileName: string): Promise<string | null> {
  // Tryb offline: okładki nie da się pobrać (tak jak przy braku pliku).
  if (isOfflineMode()) return null;
  if (Platform.OS === 'web') {
    const response = await onlineFetch(url, { method: 'HEAD' });
    return response.ok ? url : null;
  }
  const target = new File(coversDir(), fileName);
  try {
    const file = await File.downloadFileAsync(url, target, {
      idempotent: true,
      headers: DOWNLOAD_HEADERS,
    });
    return file.uri;
  } catch {
    if (target.exists) {
      target.delete();
    }
    return null;
  }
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
