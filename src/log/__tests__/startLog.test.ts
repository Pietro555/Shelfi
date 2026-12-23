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
  } finally {
    ErrorUtils.setGlobalHandler(original);
  }
});
