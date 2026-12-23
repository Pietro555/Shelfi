import type { KeyValueStore } from '@/settings/kvStore';

import { cleanLogText, createLog, formatLog, LOG_LIMIT } from '../log';
import { loggedFetch } from '../loggedFetch';

function memoryStore(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const store: KeyValueStore = { getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) };
  return { data, store };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('adresy bez parametrów (tokeny, wyszukiwanie), długi tekst skrócony', () => {
  expect(cleanLogText('Start: https://cdn.example/a.mp3?hdnea=exp=1~hmac=tajne koniec')).toBe(
    'Start: https://cdn.example/a.mp3?… koniec',
  );
  expect(cleanLogText('Co? Nic')).toBe('Co? Nic');
  expect(cleanLogText('x'.repeat(900))).toHaveLength(501);
});

test('błąd zapisuje się od razu, zwykły wpis po chwili; dziennik przeżywa restart', () => {
  const { data, store } = memoryStore();
  const log = createLog(
    () => store,
    () => 5,
  );
  log.info('start', 'a');
  expect(data['shelfi.log']).toBeUndefined();
  jest.advanceTimersByTime(1000);
  expect(data['shelfi.log']).toContain('"a"');
  log.error('odsłuch', 'b');
  const restarted = createLog(() => store);
  expect(restarted.entries().map((e) => e.text)).toEqual(['a', 'b']);
  restarted.info('start', 'c');
  expect(restarted.entries().map((e) => e.id)).toEqual([1, 2, 3]);
});

test('zostają tylko najnowsze wpisy, czyszczenie usuwa też zapis', () => {
  const { data, store } = memoryStore();
  const log = createLog(() => store);
  for (let i = 0; i <= LOG_LIMIT; i++) log.info('t', String(i));
  expect(log.entries()).toHaveLength(LOG_LIMIT);
  expect(log.entries()[0].text).toBe('1');
  log.clear();
  expect(log.entries()).toEqual([]);
  expect(data['shelfi.log']).toBe('[]');
});

test('uszkodzony zapis, brak magazynu i błąd zapisu nie psują aplikacji', () => {
  expect(createLog(() => memoryStore({ 'shelfi.log': '{zepsute' }).store).entries()).toEqual([]);
  const log = createLog(() => null);
  log.error('t', 'x');
  expect(log.entries()).toHaveLength(1);
  const full: KeyValueStore = {
    getItemSync: () => null,
    setItemSync: () => {
      throw new Error('pełny');
    },
  };
  expect(() => createLog(() => full).error('t', 'x')).not.toThrow();
});

test('słuchacz dostaje zmiany do wypisania', () => {
  const log = createLog(() => null);
  const listener = jest.fn();
  const off = log.subscribe(listener);
  log.info('t', '1');
  off();
  log.info('t', '2');
  expect(listener).toHaveBeenCalledTimes(1);
});

test('tekst do udostępnienia: nagłówek i wpisy z poziomem', () => {
  const log = createLog(
    () => null,
    () => new Date(2026, 11, 23, 15, 4, 5).getTime(),
  );
  log.error('odsłuch', 'Source error');
  expect(formatLog(log.entries(), 'Shelfi 1')).toBe('Shelfi 1\n12-23 15:04:05 BŁĄD [odsłuch] Source error');
});

describe('loggedFetch', () => {
  test('odpowiedź przechodzi bez zmian, błędny status to ostrzeżenie', async () => {
    const log = createLog(() => null);
    const res = { ok: false, status: 503 } as Response;
    const f = loggedFetch(jest.fn().mockResolvedValue(res), log, () => 0);
    await expect(f('https://musicbrainz.org/ws/2/release?query=x')).resolves.toBe(res);
    expect(log.entries()[0]).toMatchObject({
      level: 'warn',
      tag: 'sieć',
      text: 'HTTP 503 https://musicbrainz.org/ws/2/release?… (0 ms)',
    });
  });

  test('błąd sieci trafia do dziennika i dalej do wywołującego', async () => {
    const log = createLog(() => null);
    const f = loggedFetch(jest.fn().mockRejectedValue(new TypeError('Network request failed')), log, () => 0);
    await expect(f('https://a.pl/')).rejects.toThrow('Network request failed');
    expect(log.entries()[0].text).toBe('TypeError: Network request failed – https://a.pl/ (0 ms)');
  });
});
