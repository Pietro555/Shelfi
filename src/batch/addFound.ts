import { applyExtrasPatch, type ExtrasHandlers } from '@/add/releaseExtras';
import { withScannedBarcode } from '@/add/scannedBarcode';
import { DuplicateAlbumError, type NewAlbum } from '@/shelf/types';

import type { BatchStore } from './batchStore';

export interface AddFoundDeps {
  loadRelease: (mbid: string) => Promise<NewAlbum>;
  /** Okładka; reszta danych dochodzi w tle (`queueExtras`). */
  loadCover: (album: NewAlbum, on: ExtrasHandlers) => Promise<void>;
  /** Zapis na półkę; zwraca id płyty, rzuca `DuplicateAlbumError`, gdy już jest. */
  addAlbum: (album: NewAlbum) => string;
  deleteFile: (path: string) => void;
  /** Dodana płyta czeka na uzupełnienie w tle (gatunki, linki, zdjęcie płyty, opis artysty). */
  queueExtras: (albumId: string, album: NewAlbum) => void;
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Dodaje na półkę wszystkie pozycje „znaleziono”, po jednej (kolejka MusicBrainz i tak ogranicza tempo):
 * wydanie → okładka → zapis, czyli jedno zapytanie do MusicBrainz na płytę; reszta danych trafia do kolejki w tle.
 * Przy duplikacie albo błędzie pobrane pliki są kasowane. `onProgress(gotowe, wszystkie)`; `isCancelled` przerywa przed kolejną płytą.
 */
export async function addFoundItems(
  store: BatchStore,
  deps: AddFoundDeps,
  onProgress: (done: number, total: number) => void,
  isCancelled: () => boolean = () => false,
): Promise<void> {
  const queue = store.getSnapshot().filter((i) => i.status === 'found' && i.candidate);
  onProgress(0, queue.length);
  for (const [index, item] of queue.entries()) {
    if (isCancelled()) return;
    // Stan mógł się zmienić od startu (pominięta, wybrane inne wydanie, dodaje ją inna pętla).
    const current = store.getSnapshot().find((i) => i.id === item.id);
    if (current?.status !== 'found' || !current.candidate) {
      onProgress(index + 1, queue.length);
      continue;
    }
    const candidate = current.candidate;
    store.update(item.id, { status: 'adding', error: undefined });
    const files: string[] = [];
    try {
      // Wydanie wybrane po tytule (kodu nie było w MusicBrainz) dostaje zeskanowany kod.
      let album = withScannedBarcode(await deps.loadRelease(candidate.mbid), current.barcode);
      await deps.loadCover(album, {
        patch: (p) => {
          album = applyExtrasPatch(album, p);
        },
        file: (path) => files.push(path),
        discard: (path) => deps.deleteFile(path),
      });
      const albumId = deps.addAlbum(album);
      store.set(item.id, { status: 'added', albumId, title: album.title, artistCredit: candidate.artistCredit });
      deps.queueExtras(albumId, album);
    } catch (e) {
      for (const path of files) deps.deleteFile(path);
      if (e instanceof DuplicateAlbumError) {
        store.set(item.id, {
          status: 'onShelf',
          albumId: e.existingId,
          title: candidate.title,
          artistCredit: candidate.artistCredit,
        });
      } else {
        // Wydanie zostaje, żeby dało się spróbować ponownie.
        store.set(item.id, { status: 'error', error: message(e), candidate });
      }
    }
    onProgress(index + 1, queue.length);
  }
}
