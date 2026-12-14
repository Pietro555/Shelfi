import { useEffect } from 'react';

import { APP_VERSION } from '@/appVersion';

import { updateKvStore } from './kvStore';
import { clearStaleUpdates } from './nativeApkInstaller';
import { runStartupUpdateCheck } from './updateState';

/** Przy starcie aplikacji: usunięcie nieaktualnych APK i sprawdzenie nowej wersji (najwyżej raz na dobę, błędy po cichu). */
export function useStartupUpdateCheck(): void {
  useEffect(() => {
    try {
      clearStaleUpdates(APP_VERSION);
    } catch {
      // spróbujemy przy następnym starcie
    }
    void runStartupUpdateCheck(updateKvStore(), APP_VERSION).catch(() => {});
  }, []);
}
