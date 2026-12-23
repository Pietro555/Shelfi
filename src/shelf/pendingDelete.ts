import { useEffect, useSyncExternalStore } from 'react';

import { deleteCoverFile } from '@/covers/coverFiles';
import type { ShelfDb } from '@/db/types';
import { listImageRefs } from '@/storage/imageRefs';
import { fileName } from '@/storage/storageReport';

import { deleteAlbums } from './bulkEdit';
import { restoreAlbums, snapshotAlbums, type AlbumsSnapshot } from './undoDelete';

/** Tyle czasu widać „Cofnij”; dopiero potem znikają obrazy usuniętych płyt. */
export const UNDO_DELETE_MS = 8000;

/** Usunięte płyty, które można jeszcze przywrócić. */
export interface PendingDelete {
  count: number;
  /** Tytuł pierwszej płyty (do komunikatu przy usunięciu jednej). */
  title: string;
}

interface Pending extends PendingDelete {
  db: ShelfDb;
  snapshot: AlbumsSnapshot;
  files: string[];
  timer: ReturnType<typeof setTimeout>;
}

let current: Pending | null = null;
const changeListeners = new Set<() => void>();
const undoneListeners = new Set<() => void>();

function setCurrent(next: Pending | null): void {
  current = next;
  changeListeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => void changeListeners.delete(listener);
}

/** Ostatnie usunięcie, które można cofnąć, albo `null`. */
export function pendingDelete(): PendingDelete | null {
  return current;
}

export function usePendingDelete(): PendingDelete | null {
  return useSyncExternalStore(subscribe, pendingDelete, pendingDelete);
}

/**
 * Usuwa płyty z bazy od razu, ale ich obrazy zostawia do upływu `UNDO_DELETE_MS`, żeby „Cofnij” mogło
 * przywrócić wszystko. Cofnąć można tylko ostatnie usunięcie – kolejne kończy poprzednie. Gdy aplikacja zostanie
 * zamknięta przed upływem czasu, pliki usunie później sprzątanie nieużywanych obrazów.
 */
export function deleteWithUndo(db: ShelfDb, ids: string[]): void {
  finishPendingDelete();
  const snapshot = snapshotAlbums(db, ids);
  if (snapshot.albums.length === 0) return;
  const files = deleteAlbums(db, ids);
  setCurrent({
    db,
    snapshot,
    files,
    count: snapshot.albums.length,
    title: snapshot.albums[0].title,
    timer: setTimeout(finishPendingDelete, UNDO_DELETE_MS),
  });
}

/** Przywraca ostatnio usunięte płyty (o ile czas nie minął) i powiadamia widoczne ekrany. */
export function undoPendingDelete(): void {
  if (!current) return;
  const { db, snapshot, files, timer } = current;
  // Najpierw zapis: gdyby się nie udał, „Cofnij” zostaje do ponownej próby.
  restoreAlbums(db, snapshot);
  clearTimeout(timer);
  setCurrent(null);
  // Po cofnięciu zbędny może być tylko obraz płyty lub artysty dodanych w międzyczasie na nowo.
  deleteUnusedFiles(db, files);
  undoneListeners.forEach((listener) => listener());
}

/** Kończy czas na cofnięcie: kasuje obrazy usuniętych płyt. */
export function finishPendingDelete(): void {
  if (!current) return;
  const { db, files, timer } = current;
  clearTimeout(timer);
  setCurrent(null);
  deleteUnusedFiles(db, files);
}

function deleteUnusedFiles(db: ShelfDb, files: string[]): void {
  const used = new Set(
    Object.values(listImageRefs(db))
      .flat()
      .map((ref) => ref.path),
  );
  [...new Set(files)].filter((path) => !used.has(path)).forEach((path) => deleteCoverFile(path));
}

/** Pliki bez tych, które czekają na „Cofnij” (nie ma ich już w bazie, więc wyglądają na nieużywane). */
export function withoutPendingFiles<T extends { uri: string }>(files: T[]): T[] {
  if (!current) return files;
  const waiting = new Set(current.files.map(fileName));
  return files.filter((file) => !waiting.has(fileName(file.uri)));
}

export function onDeleteUndone(listener: () => void): () => void {
  undoneListeners.add(listener);
  return () => void undoneListeners.delete(listener);
}

/** Odświeża ekran, gdy użytkownik cofnie usunięcie płyt. `refresh` musi być stałą funkcją. */
export function useDeleteUndone(refresh: () => void): void {
  useEffect(() => onDeleteUndone(refresh), [refresh]);
}
