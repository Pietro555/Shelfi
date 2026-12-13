import { useSyncExternalStore } from 'react';

import type { ReleaseCandidate } from '@/musicbrainz/types';

export type BatchStatus = 'searching' | 'found' | 'many' | 'none' | 'onShelf' | 'error' | 'adding' | 'added';

/** Stan pozycji listy (bez id i kodu). Pola zależą od `status`. */
export interface BatchState {
  status: BatchStatus;
  /** found: wybrane wydanie. */
  candidate?: ReleaseCandidate;
  /** many: wydania do wyboru. */
  candidates?: ReleaseCandidate[];
  /** onShelf / added: płyta na półce. */
  albumId?: string;
  title?: string;
  artistCredit?: string;
  /** error: komunikat (wyszukiwanie albo dodawanie). */
  error?: string;
}

export interface BatchItem extends BatchState {
  id: string;
  barcode: string;
}

export interface BatchStore {
  /** Nowy kod na końcu listy (stan „szukam”); `null`, gdy ten kod już jest na liście. */
  add(barcode: string): BatchItem | null;
  /** Dopisuje pola do pozycji. */
  update(id: string, patch: Partial<BatchState>): void;
  /** Zastępuje stan pozycji (bez starych pól). */
  set(id: string, state: BatchState): void;
  remove(id: string): void;
  clear(): void;
  getSnapshot(): readonly BatchItem[];
  subscribe(listener: () => void): () => void;
}

/** Lista skanowania seryjnego w pamięci (do „Zakończ”); bez zapisu na dysk. */
export function createBatchStore(): BatchStore {
  let items: readonly BatchItem[] = [];
  let nextId = 1;
  const listeners = new Set<() => void>();
  const commit = (next: readonly BatchItem[]) => {
    items = next;
    listeners.forEach((l) => l());
  };
  const replace = (id: string, fn: (item: BatchItem) => BatchItem) => {
    if (!items.some((i) => i.id === id)) return;
    commit(items.map((i) => (i.id === id ? fn(i) : i)));
  };

  return {
    add(raw) {
      const barcode = raw.trim();
      if (items.some((i) => i.barcode === barcode)) return null;
      const item: BatchItem = { id: String(nextId++), barcode, status: 'searching' };
      commit([...items, item]);
      return item;
    },
    update: (id, patch) => replace(id, (i) => ({ ...i, ...patch })),
    set: (id, state) => replace(id, (i) => ({ id: i.id, barcode: i.barcode, ...state })),
    remove(id) {
      if (!items.some((i) => i.id === id)) return;
      commit(items.filter((i) => i.id !== id));
    },
    clear: () => commit([]),
    getSnapshot: () => items,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Wspólna lista: skaner ją wypełnia, ekran przeglądu dodaje płyty. */
export const batchStore = createBatchStore();

export function useBatchItems(store: BatchStore = batchStore): readonly BatchItem[] {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
