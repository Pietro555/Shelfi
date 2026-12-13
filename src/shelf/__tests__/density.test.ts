import { loadDensity, loadDensityAsync, saveDensity } from '../density';
import type { KeyValueStore } from '@/theme/themeStorage';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore {
  const data = { ...initial };
  return { getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) };
}

test('brak zapisu → normal', () => {
  expect(loadDensity(memoryStore())).toBe('normal');
});

test('nieznana wartość → normal', () => {
  expect(loadDensity(memoryStore({ 'shelfi.density': 'gęsty' }))).toBe('normal');
});

test('błąd magazynu → normal', () => {
  const store: KeyValueStore = {
    getItemSync: () => {
      throw new Error('db');
    },
    setItemSync: () => {},
  };
  expect(loadDensity(store)).toBe('normal');
});

test('zapis i odczyt pod kluczem shelfi.density', () => {
  const store = memoryStore();
  saveDensity(store, 'compact');
  expect(store.getItemSync('shelfi.density')).toBe('compact');
  expect(loadDensity(store)).toBe('compact');
});

test('odczyt asynchroniczny zwraca zapis albo null', async () => {
  expect(await loadDensityAsync({ ...memoryStore(), getItemAsync: async () => 'compact' })).toBe('compact');
  expect(await loadDensityAsync(memoryStore())).toBeNull();
});
