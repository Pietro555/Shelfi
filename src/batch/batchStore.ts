import { useSyncExternalStore } from 'react';

import type { ReleaseCandidate } from '@/musicbrainz/types';
import { defaultKvStore, type KeyValueStore } from '@/settings/kvStore';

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

const STORAGE_KEY = 'shelfi.batch';
const STATUSES: readonly BatchStatus[] = ['searching', 'found', 'many', 'none', 'onShelf', 'error', 'adding', 'added'];

function isItem(v: unknown): v is BatchItem {
  const i = v as Partial<BatchItem> | null;
  return typeof i?.id === 'string' && typeof i.barcode === 'string' && STATUSES.includes(i.status as BatchStatus);
}

/**
 * Lista z poprzedniego uruchomienia. Dodane płyty są już na półce, więc znikają; przerwane dodawanie wraca do
 * „znaleziono” (jeśli płyta zdążyła się zapisać, ponowne dodanie pokaże „Już na półce”).
 */
function loadItems(kv: KeyValueStore | null): BatchItem[] {
  try {
    const parsed: unknown = JSON.parse(kv?.getItemSync(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isItem)
      .filter((i) => i.status !== 'added')
      .map((i) => (i.status === 'adding' ? { ...i, status: 'found' as const } : i));
  } catch {
    return [];
  }
}

/** Lista skanowania seryjnego (do „Zakończ”), zapisywana w `kv` po każdej zmianie – przetrwa zamknięcie aplikacji. */
export function createBatchStore(kv: KeyValueStore | null = null): BatchStore {
  let items: readonly BatchItem[] = loadItems(kv);
  let nextId = items.reduce((last, i) => Math.max(last, Number(i.id) || 0), 0) + 1;
  const listeners = new Set<() => void>();
  const commit = (next: readonly BatchItem[]) => {
    items = next;
    try {
      kv?.setItemSync(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // zapis się nie udał – lista działa do końca sesji
    }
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
export const batchStore = createBatchStore(defaultKvStore());

export function useBatchItems(store: BatchStore = batchStore): readonly BatchItem[] {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
