import { Platform } from 'react-native';

import { APP_VERSION } from '@/appVersion';
import { showFatalError } from '@/errors/fatalError';

import { type AppLog, appLog, errorText } from './log';

/** Wersja aplikacji, rodzaj budowania i system – pierwsza linia dziennika. */
export function logHeader(): string {
  const build = __DEV__ ? 'Expo Go / dev' : 'APK';
  return `Shelfi ${APP_VERSION} (${build}), ${Platform.OS} ${Platform.Version}`;
}

let started = false;

/**
 * Raz na uruchomienie: wpis o starcie i zapis nieobsłużonych błędów. Błąd krytyczny pokazuje się na ekranie;
 * domyślna obsługa (w APK zamyka aplikację) zostaje dla reszty, a w trybie deweloperskim działa zawsze.
 */
export function startLog(log: AppLog = appLog): void {
  if (started) return;
  started = true;
  log.info('start', logHeader());
  if (typeof ErrorUtils === 'undefined') return;
  const previous = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
    const stack =
      error instanceof Error && error.stack ? ` | ${error.stack.split('\n').slice(1, 4).join(' ').trim()}` : '';
    log.error(isFatal ? 'awaria' : 'błąd', `${errorText(error)}${stack}`);
    const shown = isFatal === true && showFatalError(error);
    if (!shown || __DEV__) previous?.(error, isFatal);
  });
}
