import { Platform } from 'react-native';

import { isTestVariant } from '@/appVariant';
import { APP_VERSION } from '@/appVersion';

import { type AppLog, appLog, errorText } from './log';

/** Wersja aplikacji, rodzaj budowania i system – pierwsza linia dziennika. */
export function logHeader(): string {
  const build = __DEV__ ? 'Expo Go / dev' : isTestVariant() ? 'testowy APK' : 'APK';
  return `Shelfi ${APP_VERSION} (${build}), ${Platform.OS} ${Platform.Version}`;
}

let started = false;

/** Raz na uruchomienie: wpis o starcie i zapis nieobsłużonych błędów (dalej działa domyślna obsługa). */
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
    previous?.(error, isFatal);
  });
}
