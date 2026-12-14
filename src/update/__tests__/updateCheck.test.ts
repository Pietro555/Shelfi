import type { KeyValueStore } from '@/theme/themeStorage';

import { CHECK_INTERVAL_MS, checkForUpdate, loadCachedUpdate, UPDATE_KEY } from '../updateCheck';
import { getUpdate, runStartupUpdateCheck, setUpdate } from '../updateState';

const NOW = 1_800_000_000_000;
const R = { version: '1.3.0', url: 'https://example.test/shelfi-1.3.0.apk' };

function memStore(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const store: KeyValueStore = { getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) };
  return { data, store };
}
const cached = (at: number, release: unknown) => ({ [UPDATE_KEY]: JSON.stringify({ at, release }) });

afterEach(() => setUpdate(null));

test('świeże sprawdzenie – wynik z pamięci bez sieci', async () => {
  const { store } = memStore(cached(NOW - 1000, R));
  const fetchRelease = jest.fn();
  await expect(checkForUpdate({ store, currentVersion: '1.2.0', fetchRelease, now: NOW })).resolves.toEqual({
    status: 'available',
    release: R,
  });
  expect(fetchRelease).not.toHaveBeenCalled();
});

test('stare sprawdzenie – pyta sieć i zapisuje wynik', async () => {
  const { store, data } = memStore(cached(NOW - CHECK_INTERVAL_MS - 1, null));
  const fetchRelease = jest.fn().mockResolvedValue(R);
  await expect(checkForUpdate({ store, currentVersion: '1.2.0', fetchRelease, now: NOW })).resolves.toEqual({
    status: 'available',
    release: R,
  });
  expect(JSON.parse(data[UPDATE_KEY])).toEqual({ at: NOW, release: R });
});

test('force pyta sieć mimo świeżego wyniku', async () => {
  const { store } = memStore(cached(NOW - 1000, R));
  const fetchRelease = jest.fn().mockResolvedValue({ version: '1.2.0', url: R.url });
  await expect(
    checkForUpdate({ store, currentVersion: '1.2.0', fetchRelease, now: NOW, force: true }),
  ).resolves.toEqual({ status: 'none' });
  expect(fetchRelease).toHaveBeenCalledTimes(1);
});

test('błąd sieci – error i pamięć bez zmian', async () => {
  const initial = cached(NOW - CHECK_INTERVAL_MS - 1, R);
  const { store, data } = memStore(initial);
  const fetchRelease = jest.fn().mockResolvedValue(null);
  await expect(checkForUpdate({ store, currentVersion: '1.2.0', fetchRelease, now: NOW })).resolves.toEqual({
    status: 'error',
  });
  expect(data[UPDATE_KEY]).toBe(initial[UPDATE_KEY]);
});

test('po aktualizacji zapamiętane wydanie nie jest już nowsze', async () => {
  const { store } = memStore(cached(NOW - 1000, R));
  expect(loadCachedUpdate(store, '1.3.0')).toBeNull();
  expect(loadCachedUpdate(store, '1.2.0')).toEqual(R);
  await expect(checkForUpdate({ store, currentVersion: '1.3.0', fetchRelease: jest.fn(), now: NOW })).resolves.toEqual({
    status: 'none',
  });
});

test('wydanie bez pliku APK – brak aktualizacji i bez zapisu (następny start sprawdzi znów)', async () => {
  const initial = cached(NOW - CHECK_INTERVAL_MS - 1, null);
  const { store, data } = memStore(initial);
  const fetchRelease = jest.fn().mockResolvedValue({ version: '1.3.0', url: null });
  await expect(checkForUpdate({ store, currentVersion: '1.2.0', fetchRelease, now: NOW })).resolves.toEqual({
    status: 'none',
  });
  expect(data[UPDATE_KEY]).toBe(initial[UPDATE_KEY]);
  await checkForUpdate({ store, currentVersion: '1.2.0', fetchRelease, now: NOW + 1000 });
  expect(fetchRelease).toHaveBeenCalledTimes(2);
});

test('zapamiętany rozmiar pliku wraca z pamięci', () => {
  const withSize = { ...R, size: 1234 };
  const { store } = memStore(cached(NOW - 1000, withSize));
  expect(loadCachedUpdate(store, '1.2.0')).toEqual(withSize);
});

test('zapamiętany link bez pliku APK (starsza wersja aplikacji) – brak aktualizacji', async () => {
  const page = { version: '1.3.0', url: 'https://github.com/Pietro555/Shelfi/releases/tag/v1.3.0' };
  const { store } = memStore(cached(NOW - 1000, page));
  expect(loadCachedUpdate(store, '1.2.0')).toBeNull();
  await expect(checkForUpdate({ store, currentVersion: '1.2.0', fetchRelease: jest.fn(), now: NOW })).resolves.toEqual({
    status: 'none',
  });
});

test('start: wydanie bez pliku APK chowa aktualizację', async () => {
  const { store } = memStore(cached(NOW - CHECK_INTERVAL_MS - 1, null));
  await runStartupUpdateCheck(store, '1.2.0', jest.fn().mockResolvedValue({ version: '1.3.0', url: null }), NOW);
  expect(getUpdate()).toBeNull();
});

test('uszkodzona pamięć – pyta sieć', async () => {
  const { store } = memStore({ [UPDATE_KEY]: '{zły' });
  expect(loadCachedUpdate(store, '1.2.0')).toBeNull();
  const fetchRelease = jest.fn().mockResolvedValue(R);
  await checkForUpdate({ store, currentVersion: '1.2.0', fetchRelease, now: NOW });
  expect(fetchRelease).toHaveBeenCalled();
});

test('bez magazynu – pyta sieć', async () => {
  const fetchRelease = jest.fn().mockResolvedValue(R);
  await expect(checkForUpdate({ store: null, currentVersion: '1.2.0', fetchRelease, now: NOW })).resolves.toEqual({
    status: 'available',
    release: R,
  });
});

test('start: od razu wynik z pamięci, potem z sieci', async () => {
  const { store } = memStore(cached(NOW - CHECK_INTERVAL_MS - 1, R));
  let resolve!: (r: typeof R | null) => void;
  const fetchRelease = jest.fn(() => new Promise<typeof R | null>((r) => (resolve = r)));
  const done = runStartupUpdateCheck(store, '1.2.0', fetchRelease, NOW);
  expect(getUpdate()).toEqual(R);
  resolve({ version: '1.2.0', url: R.url });
  await done;
  expect(getUpdate()).toBeNull();
});

test('start: błąd sieci zostawia wynik z pamięci', async () => {
  const { store } = memStore(cached(NOW - CHECK_INTERVAL_MS - 1, R));
  await runStartupUpdateCheck(store, '1.2.0', jest.fn().mockResolvedValue(null), NOW);
  expect(getUpdate()).toEqual(R);
});
