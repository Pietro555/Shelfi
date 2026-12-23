import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { onDbChange } from './changes';

/** Zdarzenia zmian przychodzą seriami (wiersz po wierszu) – odświeżamy raz po serii. */
const CHANGE_DEBOUNCE_MS = 150;

/**
 * Odświeża widoczny ekran, gdy dane kolekcji zmieni coś innego niż on sam (np. uzupełnianie płyt w tle).
 * `refresh` musi mieć stałą tożsamość (`useCallback`).
 */
export function useDbRefresh(refresh: () => void): void {
  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const off = onDbChange(() => {
        clearTimeout(timer);
        timer = setTimeout(refresh, CHANGE_DEBOUNCE_MS);
      });
      return () => {
        off();
        clearTimeout(timer);
      };
    }, [refresh]),
  );
}
