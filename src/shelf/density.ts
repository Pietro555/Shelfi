import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { KeyValueStore } from '@/theme/themeStorage';

/** Gęstość półki: `normal` – siatka okładek, `compact` – lista wierszy. */
export type ShelfDensity = 'normal' | 'compact';

const KEY = 'shelfi.density';
const isDensity = (v: unknown): v is ShelfDensity => v === 'normal' || v === 'compact';

export function loadDensity(store: KeyValueStore): ShelfDensity {
  try {
    const value = store.getItemSync(KEY);
    return isDensity(value) ? value : 'normal';
  } catch {
    return 'normal';
  }
}

export function saveDensity(store: KeyValueStore, density: ShelfDensity): void {
  store.setItemSync(KEY, density);
}

/** Zapis odczytany asynchronicznie (web: baza startuje w tle) albo `null`. */
export async function loadDensityAsync(store: KeyValueStore): Promise<ShelfDensity | null> {
  try {
    const value = await store.getItemAsync?.(KEY);
    return isDensity(value) ? value : null;
  } catch {
    return null;
  }
}

function defaultStore(): KeyValueStore | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-sqlite/kv-store').Storage as KeyValueStore;
  } catch {
    return null;
  }
}

/** Gęstość półki zapamiętana na telefonie (jak motyw). */
export function useShelfDensity(store?: KeyValueStore | null): [ShelfDensity, (d: ShelfDensity) => void] {
  const kv = useMemo(() => (store === undefined ? defaultStore() : store), [store]);
  const [density, setDensityState] = useState<ShelfDensity>(() => (kv ? loadDensity(kv) : 'normal'));
  const changedByUser = useRef(false);

  useEffect(() => {
    if (!kv) return;
    let cancelled = false;
    loadDensityAsync(kv).then((saved) => {
      if (!cancelled && saved && !changedByUser.current) setDensityState(saved);
    });
    return () => {
      cancelled = true;
    };
  }, [kv]);

  const setDensity = useCallback(
    (next: ShelfDensity) => {
      changedByUser.current = true;
      setDensityState(next);
      try {
        if (kv) saveDensity(kv, next);
      } catch {
        // zapis się nie udał – wybór działa do końca sesji
      }
    },
    [kv],
  );

  return [density, setDensity];
}
