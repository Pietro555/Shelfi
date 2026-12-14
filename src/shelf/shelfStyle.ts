import { useCallback, useEffect, useMemo, useState } from 'react';

import { choiceSetting, defaultKvStore, type KeyValueStore } from '@/settings/kvStore';

/** Wygląd półki: `basic` – okładki i lista (jak dotąd), `spines` – grzbiety płyt na deskach. */
export type ShelfStyle = 'basic' | 'spines';

export const SHELF_STYLE_LABELS: Record<ShelfStyle, string> = {
  basic: 'Podstawowy',
  spines: 'Półka z grzbietami (Beta)',
};

const setting = choiceSetting<ShelfStyle>('shelfi.shelfStyle', ['basic', 'spines'], 'basic');

export const loadShelfStyle = setting.load;
export const saveShelfStyle = setting.save;
/** Zapis odczytany asynchronicznie (web: baza startuje w tle) albo `null`. */
export const loadShelfStyleAsync = setting.loadAsync;

/** Wybór zmieniony w Ustawieniach trafia od razu do półki, która stoi pod spodem w stosie ekranów. */
const listeners = new Set<(style: ShelfStyle) => void>();

/** Wygląd półki zapamiętany na telefonie, wspólny dla wszystkich ekranów. */
export function useShelfStyle(store?: KeyValueStore | null): [ShelfStyle, (s: ShelfStyle) => void] {
  const kv = useMemo(() => (store === undefined ? defaultKvStore() : store), [store]);
  const [style, setStyleState] = useState<ShelfStyle>(() => (kv ? loadShelfStyle(kv) : 'basic'));

  useEffect(() => {
    listeners.add(setStyleState);
    let cancelled = false;
    let changed = false;
    const onChange = () => {
      changed = true;
    };
    listeners.add(onChange);
    if (kv) {
      loadShelfStyleAsync(kv).then((saved) => {
        if (!cancelled && saved && !changed) setStyleState(saved);
      });
    }
    return () => {
      cancelled = true;
      listeners.delete(setStyleState);
      listeners.delete(onChange);
    };
  }, [kv]);

  const setStyle = useCallback(
    (next: ShelfStyle) => {
      try {
        if (kv) saveShelfStyle(kv, next);
      } catch {
        // zapis się nie udał – wybór działa do końca sesji
      }
      listeners.forEach((listener) => listener(next));
    },
    [kv],
  );

  return [style, setStyle];
}
