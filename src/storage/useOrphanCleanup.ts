import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { defaultKvStore } from '@/settings/kvStore';

import { runOrphanCleanup } from './orphanCleanup';
import { deleteFiles, listImageFiles } from './storageFiles';

/** Po starcie: po kopii automatycznej (5 s) i bez spowalniania pierwszego ekranu. */
const START_DELAY_MS = 20_000;

/** Raz na dobę, chwilę po starcie, usuwa nieużywane obrazy (jak przycisk w Pamięci). */
export function useOrphanCleanup(): void {
  const db = useDb();
  useEffect(() => {
    const store = defaultKvStore();
    if (Platform.OS === 'web' || !store) return;
    const timer = setTimeout(() => {
      try {
        runOrphanCleanup({ db, store, listImageFiles, deleteFiles });
      } catch {
        // sprzątanie nie może wywrócić aplikacji; zostaje przycisk w Pamięci
      }
    }, START_DELAY_MS);
    return () => clearTimeout(timer);
  }, [db]);
}
