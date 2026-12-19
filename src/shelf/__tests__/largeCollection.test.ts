import { createTestDb } from '@/db/testing/testDb';
import { addTestData } from '@/devTools/testData';
import { loadCollectionStats } from '@/stats/loadStats';

import { DEFAULT_FILTER, filterShelf, warmUpSearch } from '../filterShelf';
import { listShelf } from '../repository';

/**
 * Bezpiecznik przed regresją wydajności przy dużej kolekcji (1000 płyt, ok. 11 tys. utworów).
 * Progi z dużym zapasem (komputer CI bywa wolny); na telefonie czasy mierzy ekran narzędzi deweloperskich.
 */
const db = createTestDb();
addTestData(db, 1000, () => null);

function timed(fn: () => void): number {
  const start = performance.now();
  fn();
  return performance.now() - start;
}

test('odczyt półki z 1000 płyt mieści się w progu', () => {
  listShelf(db);
  expect(timed(() => listShelf(db))).toBeLessThan(400);
});

test('po przygotowaniu tekstów wyszukiwanie po utworach i z literówką jest szybkie', () => {
  const items = listShelf(db);
  warmUpSearch(items);
  expect(filterShelf(items, { ...DEFAULT_FILTER, query: 'noc' }).length).toBeGreaterThan(0);
  expect(timed(() => filterShelf(items, { ...DEFAULT_FILTER, query: 'deszcz' }))).toBeLessThan(60);
  expect(timed(() => filterShelf(items, { ...DEFAULT_FILTER, query: 'qwzx' }))).toBeLessThan(60);
});

test('warmUpSearch nie zmienia wyników wyszukiwania', () => {
  const cold = filterShelf(listShelf(db), { ...DEFAULT_FILTER, query: 'pora deszczu' });
  const warm = listShelf(db);
  warmUpSearch(warm);
  expect(filterShelf(warm, { ...DEFAULT_FILTER, query: 'pora deszczu' }).map((i) => i.id)).toEqual(
    cold.map((i) => i.id),
  );
});

test('statystyki 1000 płyt mieszczą się w progu', () => {
  loadCollectionStats(db);
  expect(timed(() => loadCollectionStats(db))).toBeLessThan(400);
});
