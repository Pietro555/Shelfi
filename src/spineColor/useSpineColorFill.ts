import { useEffect } from 'react';

import type { ShelfDb } from '@/db/types';
import type { ShelfItem } from '@/shelf/types';

import { type ComputeSpineColor, fillSpineColors } from './fillSpineColors';

/** Jedno liczenie naraz w całej aplikacji. */
let running = false;

function defaultCompute(): ComputeSpineColor | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- leniwe ładowanie modułu natywnego
    return require('./coverColor').computeCoverColor as ComputeSpineColor;
  } catch {
    return null;
  }
}

/**
 * Gdy półka pokazuje grzbiety, w tle liczy kolor z okładki płytom, które go jeszcze nie mają
 * (nowe okładki, płyty sprzed tej funkcji). Powtarza, póki pojawiają się nowe.
 */
export function useSpineColorFill(
  db: ShelfDb,
  enabled: boolean,
  items: Pick<ShelfItem, 'coverPath' | 'spineColor'>[],
  compute?: ComputeSpineColor,
): void {
  const needed = enabled && items.some((i) => i.coverPath && i.spineColor == null);
  useEffect(() => {
    if (!needed || running) return;
    const fn = compute ?? defaultCompute();
    if (!fn) return;
    running = true;
    (async () => {
      try {
        while ((await fillSpineColors(db, fn)) > 0) {
          // kolejne przejście łapie płyty dodane w trakcie
        }
      } catch {
        // błąd bazy – grzbiety zostają w kolorach palety
      } finally {
        running = false;
      }
    })();
  }, [db, needed, compute]);
}
