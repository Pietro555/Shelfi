import { loadThemeChoice, saveThemeChoice, type KeyValueStore } from '../themeStorage';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore {
  const data = { ...initial };
  return { getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) };
}

test('brak zapisu → auto', () => {
  expect(loadThemeChoice(memoryStore())).toBe('auto');
});

test('nieznana wartość → auto', () => {
  expect(loadThemeChoice(memoryStore({ 'shelfi.theme': 'fioletowy' }))).toBe('auto');
});

test('zapis i odczyt', () => {
  const store = memoryStore();
  saveThemeChoice(store, 'pink');
  expect(loadThemeChoice(store)).toBe('pink');
});

test('błąd magazynu przy odczycie → auto', () => {
  const store: KeyValueStore = {
    getItemSync: () => {
      throw new Error('db');
    },
    setItemSync: () => {},
  };
  expect(loadThemeChoice(store)).toBe('auto');
});
