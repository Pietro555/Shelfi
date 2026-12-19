import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Funkcja o stałej tożsamości, która zawsze woła najnowszą wersję `fn`. Dzięki temu wiersze list w `memo`
 * nie rysują się od nowa tylko dlatego, że ekran nadrzędny utworzył nową funkcję.
 */
export function useStableCallback<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = useRef(fn);
  useLayoutEffect(() => {
    ref.current = fn;
  });
  return useCallback((...args: A) => ref.current(...args), []);
}
