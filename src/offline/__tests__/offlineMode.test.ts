import { act, renderHook } from '@testing-library/react-native';

import type { KeyValueStore } from '@/settings/kvStore';

import {
  assertOnline,
  guardFetch,
  isOfflineMode,
  OfflineError,
  resetOfflineModeCache,
  setOfflineMode,
  useOfflineMode,
} from '../offlineMode';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItemSync: (k) => data[k] ?? null,
    setItemSync: (k, v) => void (data[k] = v),
  };
}

beforeEach(() => resetOfflineModeCache());

test('domyślnie tryb offline jest wyłączony', () => {
  expect(isOfflineMode(memoryStore())).toBe(false);
  expect(() => assertOnline(memoryStore())).not.toThrow();
});

test('bez magazynu (np. błąd modułu) tryb offline jest wyłączony', () => {
  expect(isOfflineMode(null)).toBe(false);
});

test('zapisany tryb offline obowiązuje od startu', () => {
  const store = memoryStore({ 'shelfi.offline': 'on' });
  expect(isOfflineMode(store)).toBe(true);
  expect(() => assertOnline(store)).toThrow(OfflineError);
});

test('włączenie zapisuje ustawienie i od razu blokuje sieć', () => {
  const store = memoryStore();
  expect(isOfflineMode(store)).toBe(false);
  setOfflineMode(true, store);
  expect(store.data['shelfi.offline']).toBe('on');
  expect(isOfflineMode(store)).toBe(true);
  setOfflineMode(false, store);
  expect(store.data['shelfi.offline']).toBe('off');
  expect(isOfflineMode(store)).toBe(false);
});

test('komunikat błędu mówi, gdzie wyłączyć tryb', () => {
  expect(new OfflineError().message).toMatch(/Tryb offline/);
  expect(new OfflineError().message).toMatch(/Ustawieniach/);
});

describe('guardFetch', () => {
  test('w trybie offline nie wywołuje sieci i odrzuca OfflineError', async () => {
    const store = memoryStore({ 'shelfi.offline': 'on' });
    const inner = jest.fn();
    const guarded = guardFetch(inner as unknown as typeof fetch, () => isOfflineMode(store));
    await expect(guarded('https://example.org')).rejects.toBeInstanceOf(OfflineError);
    expect(inner).not.toHaveBeenCalled();
  });

  test('online przekazuje zapytanie dalej', async () => {
    const response = { ok: true } as Response;
    const inner = jest.fn().mockResolvedValue(response);
    const guarded = guardFetch(inner as unknown as typeof fetch, () => false);
    await expect(guarded('https://example.org', { method: 'HEAD' })).resolves.toBe(response);
    expect(inner).toHaveBeenCalledWith('https://example.org', { method: 'HEAD' });
  });

  test('stan sprawdzany przy każdym zapytaniu, nie przy tworzeniu', async () => {
    let offline = false;
    const inner = jest.fn().mockResolvedValue({ ok: true });
    const guarded = guardFetch(inner as unknown as typeof fetch, () => offline);
    await guarded('https://a');
    offline = true;
    await expect(guarded('https://b')).rejects.toBeInstanceOf(OfflineError);
    expect(inner).toHaveBeenCalledTimes(1);
  });
});

test('hook: zmiana działa od razu we wszystkich miejscach', async () => {
  const store = memoryStore();
  const first = await renderHook(() => useOfflineMode(store));
  const second = await renderHook(() => useOfflineMode(store));
  expect(first.result.current[0]).toBe(false);
  await act(() => first.result.current[1](true));
  expect(first.result.current[0]).toBe(true);
  expect(second.result.current[0]).toBe(true);
  expect(isOfflineMode(store)).toBe(true);
});
