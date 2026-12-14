import { useCallback, useMemo, useState } from 'react';

export interface Selection {
  /** Tryb zaznaczania (co najmniej jedna płyta zaznaczona). */
  active: boolean;
  selected: ReadonlySet<string>;
  /** Długie przytrzymanie: włącza tryb i zaznacza płytę (w trybie tylko dokłada). */
  start: (id: string) => void;
  /** Stuknięcie w trybie zaznaczania. */
  toggle: (id: string) => void;
  selectAll: (ids: string[]) => void;
  clear: () => void;
}

const EMPTY: ReadonlySet<string> = new Set();

/** Zaznaczenie płyt na półce. `existingIds` – płyty w bazie; usunięte wypadają z zaznaczenia. */
export function useSelection(existingIds: string[]): Selection {
  const [raw, setSelected] = useState<ReadonlySet<string>>(EMPTY);
  // Zaznaczenie liczone z płyt, które jeszcze są (usunięte w innym miejscu po prostu wypadają).
  const selected = useMemo(() => {
    if (raw.size === 0) return raw;
    const existing = new Set(existingIds);
    const next = new Set([...raw].filter((id) => existing.has(id)));
    return next.size === raw.size ? raw : next;
  }, [raw, existingIds]);

  const start = useCallback((id: string) => setSelected((prev) => (prev.has(id) ? prev : new Set(prev).add(id))), []);
  const toggle = useCallback(
    (id: string) =>
      setSelected((prev) => {
        const next = new Set(prev);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    [],
  );
  const selectAll = useCallback((ids: string[]) => setSelected((prev) => new Set([...prev, ...ids])), []);
  const clear = useCallback(() => setSelected(EMPTY), []);

  return useMemo(
    () => ({ active: selected.size > 0, selected, start, toggle, selectAll, clear }),
    [selected, start, toggle, selectAll, clear],
  );
}
