import { autoBackupFileName, filesToRotate, shouldAutoBackup } from '../plan';
import type { AutoBackupSettings } from '../settings';

const on: AutoBackupSettings = { enabled: true, folderUri: 'content://tree/x', interval: 'day', keep: 5, kind: 'full' };
const at = (s: string) => new Date(s).getTime();
const stamp = (count: number, lastChange: number) => ({ count, firstChange: 0, lastChange });

describe('shouldAutoBackup', () => {
  const now = at('2026-12-14T18:00:00');

  test('pierwsza kopia, gdy są płyty, a kopii jeszcze nie było', () => {
    expect(shouldAutoBackup(on, null, stamp(3, at('2026-12-14T10:00:00')), now)).toBe(true);
  });

  test('nie robi kopii: wyłączona, bez folderu, pusta półka', () => {
    const s = stamp(3, 1);
    expect(shouldAutoBackup({ ...on, enabled: false }, null, s, now)).toBe(false);
    expect(shouldAutoBackup({ ...on, folderUri: null }, null, s, now)).toBe(false);
    expect(shouldAutoBackup(on, null, stamp(0, 0), now)).toBe(false);
  });

  test('bez zmian od ostatniej kopii – nic', () => {
    const backup = { count: 3, lastChange: at('2026-12-10T10:00:00'), at: at('2026-12-10T11:00:00') };
    expect(shouldAutoBackup(on, backup, stamp(3, backup.lastChange), now)).toBe(false);
  });

  test('codziennie: zmiana, ale kopia już dziś – czeka do jutra', () => {
    const backup = { count: 3, lastChange: at('2026-12-14T08:00:00'), at: at('2026-12-14T09:00:00') };
    const changed = stamp(4, at('2026-12-14T12:00:00'));
    expect(shouldAutoBackup(on, backup, changed, now)).toBe(false);
    expect(shouldAutoBackup(on, backup, changed, at('2026-12-15T00:30:00'))).toBe(true);
  });

  test('co tydzień: 7 dni od ostatniej kopii', () => {
    const weekly = { ...on, interval: 'week' as const };
    const backup = { count: 3, lastChange: 1, at: at('2026-12-08T20:00:00') };
    const changed = stamp(4, at('2026-12-09T12:00:00'));
    expect(shouldAutoBackup(weekly, backup, changed, at('2026-12-14T23:00:00'))).toBe(false);
    expect(shouldAutoBackup(weekly, backup, changed, at('2026-12-15T08:00:00'))).toBe(true);
  });

  test('edycja bez zmiany liczby płyt też się liczy', () => {
    const backup = { count: 3, lastChange: at('2026-12-10T10:00:00'), at: at('2026-12-10T11:00:00') };
    expect(shouldAutoBackup(on, backup, stamp(3, at('2026-12-12T10:00:00')), now)).toBe(true);
  });
});

test('nazwa pliku z lokalną datą i godziną', () => {
  expect(autoBackupFileName(new Date(2026, 11, 4, 7, 5))).toBe('shelfi-auto-2026-12-04-0705.json');
});

describe('filesToRotate', () => {
  const names = [
    'shelfi-auto-2026-12-10-1200.json',
    'shelfi-auto-2026-12-14-0900.json',
    'shelfi-kopia-2026-12-01.json',
    'shelfi-auto-2026-12-12-1800.json',
    'shelfi-auto-2026-12-13-0700 (1).json',
    'zdjecie.jpg',
    'shelfi-auto-2026-12-11-1200.json',
  ];

  test('usuwa najstarsze automatyczne kopie ponad limit, innych plików nie rusza', () => {
    expect(filesToRotate(names, 3).sort()).toEqual([
      'shelfi-auto-2026-12-10-1200.json',
      'shelfi-auto-2026-12-11-1200.json',
    ]);
  });

  test('limit 1 zostawia tylko najnowszą', () => {
    expect(filesToRotate(names, 1)).toHaveLength(4);
    expect(filesToRotate(names, 1)).not.toContain('shelfi-auto-2026-12-14-0900.json');
  });

  test('mniej plików niż limit – nic do usunięcia', () => {
    expect(filesToRotate(names, 10)).toEqual([]);
  });
});
