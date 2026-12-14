import { useCallback, useEffect, useMemo, useState } from 'react';

import type { KeyValueStore } from '@/theme/themeStorage';

/** Wygląd półki: `basic` – okładki i lista (jak dotąd), `spines` – grzbiety płyt na deskach. */
export type ShelfStyle = 'basic' | 'spines';

export const SHELF_STYLE_LABELS: Record<ShelfStyle, string> = {
  basic: 'Podstawowy',
  spines: 'Półka z grzbietami (Beta)',
};

const KEY = 'shelfi.shelfStyle';
const isStyle = (v: unknown): v is ShelfStyle => v === 'basic' || v === 'spines';

export function loadShelfStyle(store: KeyValueStore): ShelfStyle {
  try {
    const value = store.getItemSync(KEY);
    return isStyle(value) ? value : 'basic';
  } catch {
    return 'basic';
  }
}

export function saveShelfStyle(store: KeyValueStore, style: ShelfStyle): void {
  store.setItemSync(KEY, style);
}

/** Zapis odczytany asynchronicznie (web: baza startuje w tle) albo `null`. */
export async function loadShelfStyleAsync(store: KeyValueStore): Promise<ShelfStyle | null> {
  try {
    const value = await store.getItemAsync?.(KEY);
    return isStyle(value) ? value : null;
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

/** Wybór zmieniony w Ustawieniach trafia od razu do półki, która stoi pod spodem w stosie ekranów. */
const listeners = new Set<(style: ShelfStyle) => void>();

/** Wygląd półki zapamiętany na telefonie, wspólny dla wszystkich ekranów. */
export function useShelfStyle(store?: KeyValueStore | null): [ShelfStyle, (s: ShelfStyle) => void] {
  const kv = useMemo(() => (store === undefined ? defaultStore() : store), [store]);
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
