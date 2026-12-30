import { onFatalError } from '@/errors/fatalError';

import { createLog } from '../log';
import { startLog } from '../startLog';

test('start: wpis z wersją raz; nieobsłużony błąd trafia do dziennika i do domyślnej obsługi', () => {
  const original = ErrorUtils.getGlobalHandler();
  const previous = jest.fn();
  ErrorUtils.setGlobalHandler(previous);
  try {
    const log = createLog(() => null);
    startLog(log);
    startLog(log);
    expect(log.entries()).toHaveLength(1);
    expect(log.entries()[0].text).toMatch(/^Shelfi \d+\.\d+\.\d+ /);
    const error = new Error('bum');
    ErrorUtils.getGlobalHandler()(error, true);
    expect(log.entries()[1]).toMatchObject({ level: 'error', tag: 'awaria' });
    expect(log.entries()[1].text).toMatch(/^Error: bum/);
    expect(previous).toHaveBeenCalledWith(error, true);

    // W APK (bez __DEV__) błąd pokazany na ekranie nie zamyka aplikacji.
    const dev = __DEV__;
    const globals = globalThis as unknown as { __DEV__: boolean };
    const shown = jest.fn();
    const off = onFatalError(shown);
    globals.__DEV__ = false;
    try {
      previous.mockClear();
      ErrorUtils.getGlobalHandler()(error, true);
      expect(shown).toHaveBeenCalledWith(error);
      expect(previous).not.toHaveBeenCalled();
      ErrorUtils.getGlobalHandler()(error, false);
      expect(shown).toHaveBeenCalledTimes(1);
      expect(previous).toHaveBeenCalledWith(error, false);
      off();
      ErrorUtils.getGlobalHandler()(error, true);
      expect(previous).toHaveBeenCalledWith(error, true);
    } finally {
      globals.__DEV__ = dev;
      off();
    }
  } finally {
    ErrorUtils.setGlobalHandler(original);
  }
});
