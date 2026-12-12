import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { newId } from '@/db/id';

export function coversDir(): Directory {
  const dir = new Directory(Paths.document, 'covers');
  if (!dir.exists) {
    dir.create({ intermediates: true });
  }
  return dir;
}

/** Pobiera obraz (zdjęcie artysty) do katalogu okładek pod nową nazwą; `null`, gdy się nie uda. */
export function downloadImageFile(url: string, prefix: string): Promise<string | null> {
  return downloadCoverFile(url, `${prefix}-${newId()}.jpg`);
}

/** Kasuje pliki podglądu zapisane jako ścieżki rozdzielone znakiem nowej linii. */
export function deletePreviewFiles(joined: string | null): void {
  for (const path of (joined ?? '').split('\n')) {
    deleteCoverFile(path || null);
  }
}

/**
 * Pobiera plik okładki do katalogu aplikacji. Na web (tylko podgląd deweloperski) zapisu plików nie ma,
 * więc zwracamy adres zdalny.
 */
export async function downloadCoverFile(url: string, fileName: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    const response = await fetch(url, { method: 'HEAD' });
    return response.ok ? url : null;
  }
  const target = new File(coversDir(), fileName);
  try {
    const file = await File.downloadFileAsync(url, target, {
      idempotent: true,
    });
    return file.uri;
  } catch {
    if (target.exists) {
      target.delete();
    }
    return null;
  }
}

/** Kopiuje zdjęcie wybrane z aparatu/galerii do katalogu okładek. */
export function saveCoverFromDevice(uri: string): string {
  if (Platform.OS === 'web') {
    return uri;
  }
  const source = new File(uri);
  const target = new File(coversDir(), `cover-${newId()}.jpg`);
  source.copy(target);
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
