import { useEffect } from 'react';

import { APP_VERSION } from '@/appVersion';

import { updateKvStore } from './kvStore';
import { runStartupUpdateCheck } from './updateState';

/** Przy starcie aplikacji: sprawdzenie nowej wersji (najwyżej raz na dobę, błędy po cichu). */
export function useStartupUpdateCheck(): void {
  useEffect(() => {
    void runStartupUpdateCheck(updateKvStore(), APP_VERSION).catch(() => {});
  }, []);
}
