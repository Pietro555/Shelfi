import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { dbChangeVersion, onDbChange } from '@/db/changes';
import type { ShelfDb } from '@/db/types';

import { listShelf } from './repository';
import type { ShelfItem } from './types';

/** Zdarzenia zmian przychodzą seriami (wiersz po wierszu) – półkę czytamy raz po serii. */
const CHANGE_DEBOUNCE_MS = 150;

/**
 * Płyty na półce. Przy powrocie na ekran baza jest czytana tylko wtedy, gdy coś się w niej zmieniło;
 * zmiana zgłoszona, gdy ekran jest widoczny (zdarzenia są asynchroniczne), odświeża półkę sama.
 * Zwraca też `reload` do wymuszenia odczytu.
 */
export function useShelfItems(db: ShelfDb): [ShelfItem[], () => void] {
  const [items, setItems] = useState<ShelfItem[]>([]);
  const loadedVersion = useRef<number | null>(null);
  const focused = useRef(false);

  const reload = useCallback(() => {
    loadedVersion.current = dbChangeVersion();
    setItems(listShelf(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      const version = dbChangeVersion();
      if (version === null || version !== loadedVersion.current) reload();
      return () => {
        focused.current = false;
      };
    }, [reload]),
  );

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onDbChange(() => {
      if (!focused.current) return;
      clearTimeout(timer);
      timer = setTimeout(reload, CHANGE_DEBOUNCE_MS);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, [reload]);

  return [items, reload];
}
