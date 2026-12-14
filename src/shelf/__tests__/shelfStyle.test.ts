import { act, renderHook } from '@testing-library/react-native';

import { loadShelfStyle, loadShelfStyleAsync, saveShelfStyle, useShelfStyle } from '../shelfStyle';
import type { KeyValueStore } from '@/theme/themeStorage';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore {
  const data = { ...initial };
  return { getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) };
}

test('brak zapisu albo nieznana wartość → basic', () => {
  expect(loadShelfStyle(memoryStore())).toBe('basic');
  expect(loadShelfStyle(memoryStore({ 'shelfi.shelfStyle': 'regał' }))).toBe('basic');
});

test('błąd magazynu → basic', () => {
  const store: KeyValueStore = {
    getItemSync: () => {
      throw new Error('db');
    },
    setItemSync: () => {},
  };
  expect(loadShelfStyle(store)).toBe('basic');
});

test('zapis i odczyt pod kluczem shelfi.shelfStyle', () => {
  const store = memoryStore();
  saveShelfStyle(store, 'spines');
  expect(store.getItemSync('shelfi.shelfStyle')).toBe('spines');
  expect(loadShelfStyle(store)).toBe('spines');
});

test('odczyt asynchroniczny zwraca zapis albo null', async () => {
  expect(await loadShelfStyleAsync({ ...memoryStore(), getItemAsync: async () => 'spines' })).toBe('spines');
  expect(await loadShelfStyleAsync(memoryStore())).toBeNull();
});

test('zmiana w jednym miejscu (Ustawienia) od razu widoczna w drugim (półka)', async () => {
  const store = memoryStore();
  const settings = await renderHook(() => useShelfStyle(store));
  const shelf = await renderHook(() => useShelfStyle(store));
  expect(shelf.result.current[0]).toBe('basic');
  await act(async () => settings.result.current[1]('spines'));
  expect(shelf.result.current[0]).toBe('spines');
  expect(store.getItemSync('shelfi.shelfStyle')).toBe('spines');
});
