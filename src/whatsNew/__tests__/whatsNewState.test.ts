import type { KeyValueStore } from '@/settings/kvStore';

import { decideWhatsNew, forgetWhatsNewSeen, markWhatsNewSeen, PENDING_LIMIT_MS, WHATS_NEW_KEY } from '../whatsNewState';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };
  return { data, getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) };
}

const NOW = 1_000_000_000_000;

test('świeża instalacja (pusta kolekcja) – bez okna, zapamiętuje wersję', () => {
  const store = memoryStore();
  expect(decideWhatsNew({ store, currentVersion: '1.4.0', hasCollection: false, now: NOW })).toEqual({ show: false });
  expect(JSON.parse(store.data[WHATS_NEW_KEY])).toEqual({ version: '1.4.0' });
});

test('aktualizacja z wersji sprzed funkcji (jest kolekcja) – okno z opisem bieżącej wersji', () => {
  const store = memoryStore();
  expect(decideWhatsNew({ store, currentVersion: '1.4.0', hasCollection: true, now: NOW })).toEqual({
    show: true,
    after: null,
  });
});

test('ta sama albo starsza wersja – bez okna', () => {
  const store = memoryStore({ [WHATS_NEW_KEY]: JSON.stringify({ version: '1.4.0' }) });
  expect(decideWhatsNew({ store, currentVersion: '1.4.0', hasCollection: true, now: NOW })).toEqual({ show: false });
  expect(decideWhatsNew({ store, currentVersion: '1.3.9', hasCollection: true, now: NOW })).toEqual({ show: false });
});

test('nowsza wersja – okno od widzianej wersji; oczekiwanie liczone od pierwszej próby', () => {
  const store = memoryStore({ [WHATS_NEW_KEY]: JSON.stringify({ version: '1.3.3' }) });
  expect(decideWhatsNew({ store, currentVersion: '1.4.1', hasCollection: true, now: NOW })).toEqual({
    show: true,
    after: '1.3.3',
  });
  expect(JSON.parse(store.data[WHATS_NEW_KEY])).toEqual({ version: '1.3.3', pendingSince: NOW });
  // kolejny start (np. wcześniej nie było internetu) nie przesuwa początku
  decideWhatsNew({ store, currentVersion: '1.4.1', hasCollection: true, now: NOW + 1000 });
  expect(JSON.parse(store.data[WHATS_NEW_KEY]).pendingSince).toBe(NOW);
});

test('po 7 dniach bez udanego pobrania – odpuszcza i zapamiętuje wersję', () => {
  const store = memoryStore({ [WHATS_NEW_KEY]: JSON.stringify({ version: '1.3.3', pendingSince: NOW }) });
  expect(
    decideWhatsNew({ store, currentVersion: '1.4.0', hasCollection: true, now: NOW + PENDING_LIMIT_MS + 1 }),
  ).toEqual({ show: false });
  expect(JSON.parse(store.data[WHATS_NEW_KEY])).toEqual({ version: '1.4.0' });
});

test('uszkodzony zapis traktowany jak brak', () => {
  const store = memoryStore({ [WHATS_NEW_KEY]: '{zepsute' });
  expect(decideWhatsNew({ store, currentVersion: '1.4.0', hasCollection: false, now: NOW })).toEqual({ show: false });
});

test('markWhatsNewSeen zapisuje wersję', () => {
  const store = memoryStore();
  markWhatsNewSeen(store, '1.4.0');
  expect(JSON.parse(store.data[WHATS_NEW_KEY])).toEqual({ version: '1.4.0' });
});

test('forgetWhatsNewSeen – kolejny start z kolekcją pokaże opis bieżącej wersji', () => {
  const store = memoryStore({ [WHATS_NEW_KEY]: JSON.stringify({ version: '1.4.0' }) });
  forgetWhatsNewSeen(store);
  expect(decideWhatsNew({ store, currentVersion: '1.4.0', hasCollection: true, now: NOW })).toEqual({
    show: true,
    after: null,
  });
});
