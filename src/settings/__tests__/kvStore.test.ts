import { choiceSetting, type KeyValueStore } from '../kvStore';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItemSync: (k) => data[k] ?? null,
    setItemSync: (k, v) => void (data[k] = v),
    getItemAsync: async (k) => data[k] ?? null,
  };
}

const size = choiceSetting('test.size', ['s', 'm', 'l'] as const, 'm');

test('odczyt zapisanej wartości, a nieznana lub brak – wartość domyślna', () => {
  expect(size.load(memoryStore({ 'test.size': 'l' }))).toBe('l');
  expect(size.load(memoryStore({ 'test.size': 'xl' }))).toBe('m');
  expect(size.load(memoryStore())).toBe('m');
});

test('błąd odczytu synchronicznego – wartość domyślna', () => {
  const broken: KeyValueStore = {
    getItemSync: () => {
      throw new Error('web');
    },
    setItemSync: () => {},
  };
  expect(size.load(broken)).toBe('m');
});

test('zapis i odczyt asynchroniczny (null przy braku albo błędzie)', async () => {
  const store = memoryStore();
  size.save(store, 's');
  expect(store.data['test.size']).toBe('s');
  expect(await size.loadAsync(store)).toBe('s');
  expect(await size.loadAsync(memoryStore())).toBeNull();
  expect(await size.loadAsync({ getItemSync: () => null, setItemSync: () => {} })).toBeNull();
});
