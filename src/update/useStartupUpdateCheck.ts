import { useEffect } from 'react';

import { isTestVariant } from '@/appVariant';
import { APP_VERSION } from '@/appVersion';
import { isOfflineMode } from '@/offline/offlineMode';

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
    // Wydania to zwykła aplikacja, więc „Shelfi Test” nie ma się do czego aktualizować.
    if (isTestVariant()) return;
    // Tryb offline: bez sprawdzania (i bez zapisu „sprawdzono dziś”) – sprawdzi start po wyłączeniu trybu.
    if (isOfflineMode()) return;
    void runStartupUpdateCheck(updateKvStore(), APP_VERSION).catch(() => {});
  }, []);
}
