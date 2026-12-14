import type { KeyValueStore } from '@/settings/kvStore';

import { loadShelfSort, saveShelfSort } from '../shelfSort';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore {
  const data = { ...initial };
  return { getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) };
}

test('sortowanie zapamiętane pod shelfi.shelfSort, domyślnie po artyście', () => {
  const store = memoryStore();
  expect(loadShelfSort(store)).toBe('artist');
  saveShelfSort(store, 'manual');
  expect(store.getItemSync('shelfi.shelfSort')).toBe('manual');
  expect(loadShelfSort(store)).toBe('manual');
  expect(loadShelfSort(memoryStore({ 'shelfi.shelfSort': 'cokolwiek' }))).toBe('artist');
});
