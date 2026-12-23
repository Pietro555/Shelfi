import { useCallback, useEffect, useMemo, useState } from 'react';

import { appLog } from '@/log/log';
import { loggedFetch } from '@/log/loggedFetch';
import { choiceSetting, defaultKvStore, type KeyValueStore } from '@/settings/kvStore';

/**
 * Tryb offline: aplikacja nie łączy się z internetem, nawet gdy telefon ma połączenie. Każde zapytanie
 * idzie przez `onlineFetch` (albo `assertOnline` przed pobraniem pliku), więc blokada działa w jednym miejscu.
 */
const setting = choiceSetting<'on' | 'off'>('shelfi.offline', ['on', 'off'], 'off');

export const OFFLINE_MESSAGE =
  'Tryb offline jest włączony – aplikacja nie łączy się z internetem. Wyłączysz go w Ustawieniach.';

export class OfflineError extends Error {
  constructor() {
    super(OFFLINE_MESSAGE);
    this.name = 'OfflineError';
  }
}

/** Ostatnio odczytane albo wybrane ustawienie – zapytania nie czytają magazynu za każdym razem. */
let cached: boolean | null = null;
const listeners = new Set<(offline: boolean) => void>();

function resolveStore(store: KeyValueStore | null | undefined): KeyValueStore | null {
  return store === undefined ? defaultKvStore() : store;
}

/** Czy tryb offline jest włączony (do sprawdzenia poza komponentami). */
export function isOfflineMode(store?: KeyValueStore | null): boolean {
  if (cached === null) {
    const kv = resolveStore(store);
    cached = kv ? setting.load(kv) === 'on' : false;
  }
  return cached;
}

/** Włącza albo wyłącza tryb offline; zmiana obowiązuje od razu w całej aplikacji. */
export function setOfflineMode(offline: boolean, store?: KeyValueStore | null): void {
  try {
    const kv = resolveStore(store);
    if (kv) setting.save(kv, offline ? 'on' : 'off');
  } catch {
    // zapis się nie udał – wybór działa do końca sesji
  }
  cached = offline;
  listeners.forEach((listener) => listener(offline));
}

/** Słuchacz zmiany trybu offline poza komponentami; zwraca funkcję wypisującą. */
export function onOfflineModeChange(listener: (offline: boolean) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Rzuca `OfflineError`, gdy tryb offline jest włączony (np. przed pobraniem pliku przez moduł natywny). */
export function assertOnline(store?: KeyValueStore | null): void {
  if (isOfflineMode(store)) throw new OfflineError();
}

/** `fetch`, który w trybie offline nie wysyła zapytania (stan sprawdzany przy każdym wywołaniu). */
export function guardFetch(inner: typeof fetch, offline: () => boolean = () => isOfflineMode()): typeof fetch {
  return (input, init) => (offline() ? Promise.reject(new OfflineError()) : inner(input, init));
}

/** Wspólny `fetch` aplikacji – globalny `fetch` brany przy wywołaniu (testy mogą go podmienić). */
export const onlineFetch: typeof fetch = guardFetch(loggedFetch((input, init) => fetch(input, init), appLog));

/** Tylko dla testów: zapomina odczytane ustawienie. */
export function resetOfflineModeCache(): void {
  cached = null;
}

/** Ustawienie trybu offline dla ekranów; zmiana obowiązuje od razu we wszystkich miejscach. */
export function useOfflineMode(store?: KeyValueStore | null): [boolean, (offline: boolean) => void] {
  const kv = useMemo(() => resolveStore(store), [store]);
  const [offline, setState] = useState<boolean>(() => isOfflineMode(kv));

  useEffect(() => {
    listeners.add(setState);
    let cancelled = false;
    let changed = false;
    const onChange = () => {
      changed = true;
    };
    listeners.add(onChange);
    // Web: baza startuje w tle, więc odczyt synchroniczny mógł dać wartość domyślną.
    if (kv) {
      setting.loadAsync(kv).then((saved) => {
        if (!cancelled && saved && !changed) {
          cached = saved === 'on';
          setState(saved === 'on');
        }
      });
    }
    return () => {
      cancelled = true;
      listeners.delete(setState);
      listeners.delete(onChange);
    };
  }, [kv]);

  const set = useCallback((next: boolean) => setOfflineMode(next, kv), [kv]);
  return [offline, set];
}
