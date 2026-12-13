import { useSyncExternalStore } from 'react';

import { addFoundItems, type AddFoundDeps } from './addFound';
import type { BatchStore } from './batchStore';

export type AddAllProgress = { done: number; total: number } | null;

export interface AddAllRunner {
  /** Dodaje wszystkie znalezione; gdy dodawanie już trwa, zwraca trwające (bez drugiej pętli). */
  start(store: BatchStore, deps: AddFoundDeps): Promise<void>;
  getSnapshot(): AddAllProgress;
  subscribe(listener: () => void): () => void;
}

/**
 * Dodawanie „wszystkich” poza ekranem: trwa także po wyjściu z listy, a ponownie otwarty ekran widzi postęp
 * (i nie pozwala wtedy wyczyścić listy).
 */
export function createAddAllRunner(): AddAllRunner {
  let progress: AddAllProgress = null;
  let running: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const emit = (next: AddAllProgress) => {
    progress = next;
    listeners.forEach((l) => l());
  };
  return {
    start(store, deps) {
      if (running) return running;
      running = addFoundItems(store, deps, (done, total) => emit({ done, total })).finally(() => {
        running = null;
        emit(null);
      });
      return running;
    },
    getSnapshot: () => progress,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const addAllRunner = createAddAllRunner();

export function useAddAllProgress(runner: AddAllRunner = addAllRunner): AddAllProgress {
  return useSyncExternalStore(runner.subscribe, runner.getSnapshot, runner.getSnapshot);
}
