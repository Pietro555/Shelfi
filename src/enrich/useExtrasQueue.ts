import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { onOfflineModeChange } from '@/offline/offlineMode';

import { extrasQueue, type ExtrasQueue } from './extrasQueue';
import { extrasQueueDeps } from './services';

/**
 * Uruchamia kolejkę uzupełniania płyt przy starcie (dokańcza poprzednią). Po powrocie do aplikacji i po
 * wyłączeniu trybu offline kolejka próbuje od razu, bez czekania na koniec przerwy po błędzie.
 */
export function useExtrasQueue(queue: ExtrasQueue = extrasQueue): void {
  const db = useDb();
  useEffect(() => {
    queue.start(db, extrasQueueDeps);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') queue.wake();
    });
    const unsubscribe = onOfflineModeChange((offline) => {
      if (!offline) queue.wake();
    });
    return () => {
      appState.remove();
      unsubscribe();
    };
  }, [db, queue]);
}
