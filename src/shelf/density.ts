import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { choiceSetting, defaultKvStore, type KeyValueStore } from '@/settings/kvStore';

/** Gęstość półki: `normal` – siatka okładek, `compact` – lista wierszy. */
export type ShelfDensity = 'normal' | 'compact';

const setting = choiceSetting<ShelfDensity>('shelfi.density', ['normal', 'compact'], 'normal');

export const loadDensity = setting.load;
export const saveDensity = setting.save;
/** Zapis odczytany asynchronicznie (web: baza startuje w tle) albo `null`. */
export const loadDensityAsync = setting.loadAsync;

/** Gęstość półki zapamiętana na telefonie (jak motyw). */
export function useShelfDensity(store?: KeyValueStore | null): [ShelfDensity, (d: ShelfDensity) => void] {
  const kv = useMemo(() => (store === undefined ? defaultKvStore() : store), [store]);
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
