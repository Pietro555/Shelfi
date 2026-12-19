import type { ShelfDb } from '@/db/types';
import { DEFAULT_FILTER, filterShelf } from '@/shelf/filterShelf';
import { listShelf } from '@/shelf/repository';
import { loadCollectionStats } from '@/stats/loadStats';

export interface Measurement {
  label: string;
  ms: number;
  detail?: string;
}

/** Czasy najcięższych operacji na tym telefonie (tylko narzędzia deweloperskie). */
export function measureShelf(db: ShelfDb, clock: () => number = () => performance.now()): Measurement[] {
  const time = <T>(fn: () => T): [T, number] => {
    const start = clock();
    const result = fn();
    return [result, clock() - start];
  };
  const [items, readMs] = time(() => listShelf(db));
  // Nowa lista z bazy: teksty do szukania nie są jeszcze przygotowane (jak po powrocie na półkę).
  const fresh = listShelf(db);
  const [, firstMs] = time(() => filterShelf(fresh, { ...DEFAULT_FILTER, query: 'noc' }));
  const [, nextMs] = time(() => filterShelf(fresh, { ...DEFAULT_FILTER, query: 'nocn' }));
  const [, statsMs] = time(() => loadCollectionStats(db));
  return [
    { label: 'Odczyt półki', ms: readMs, detail: `płyt: ${items.length}` },
    { label: 'Pierwsze wyszukiwanie', ms: firstMs },
    { label: 'Kolejne wyszukiwanie', ms: nextMs },
    { label: 'Statystyki', ms: statsMs },
  ];
}
