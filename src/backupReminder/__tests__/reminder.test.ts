import { createTestDb } from '@/db/testing/testDb';
import { addAlbum, deleteAlbum, updateAlbum } from '@/shelf/repository';
import type { KeyValueStore } from '@/theme/themeStorage';

import { collectionStamp, planReminder, DAY_MS } from '../plan';
import {
  loadBackupState,
  loadReminderSettings,
  recordBackup,
  saveReminderSettings,
  setReminderEnabled,
} from '../reminderStorage';
import { syncReminder, type ReminderScheduler } from '../syncReminder';

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) };
}

const album = (title: string) => ({
  source: 'MANUAL' as const,
  title,
  artists: [{ artist: { name: 'A' } }],
  tracks: [],
});

describe('collectionStamp', () => {
  test('liczba płyt i ostatnia zmiana (dodanie albo edycja)', () => {
    const db = createTestDb();
    expect(collectionStamp(db)).toEqual({ count: 0, lastChange: 0 });
    const id = addAlbum(db, album('A'), 1000);
    addAlbum(db, album('B'), 2000);
    expect(collectionStamp(db)).toEqual({ count: 2, lastChange: 2000 });
    updateAlbum(db, id, { title: 'A2', year: null, label: null, notes: null, format: 'CD' }, 5000);
    expect(collectionStamp(db)).toEqual({ count: 2, lastChange: 5000 });
    deleteAlbum(db, id);
    expect(collectionStamp(db).count).toBe(1);
  });
});

describe('planReminder', () => {
  const now = 100 * DAY_MS;
  const on = { enabled: true, interval: 'week' as const };

  test('wyłączone albo pusta półka – brak przypomnienia', () => {
    expect(planReminder({ ...on, enabled: false }, null, { count: 3, lastChange: 1 }, now)).toBeNull();
    expect(planReminder(on, null, { count: 0, lastChange: 0 }, now)).toBeNull();
  });

  test('brak zmian od kopii – brak przypomnienia', () => {
    const backup = { count: 3, lastChange: 50 * DAY_MS, at: 99 * DAY_MS };
    expect(planReminder(on, backup, { count: 3, lastChange: 50 * DAY_MS }, now)).toBeNull();
  });

  test('zmiana od kopii – tydzień albo miesiąc po kopii', () => {
    const backup = { count: 3, lastChange: 50 * DAY_MS, at: 99 * DAY_MS };
    const stamp = { count: 4, lastChange: 99.5 * DAY_MS };
    expect(planReminder(on, backup, stamp, now)?.getTime()).toBe(106 * DAY_MS);
    expect(planReminder({ ...on, interval: 'month' }, backup, stamp, now)?.getTime()).toBe(129 * DAY_MS);
  });

  test('edycja bez zmiany liczby płyt też się liczy', () => {
    const backup = { count: 3, lastChange: 50 * DAY_MS, at: 99 * DAY_MS };
    expect(planReminder(on, backup, { count: 3, lastChange: 99.9 * DAY_MS }, now)).not.toBeNull();
  });

  test('nigdy nie było kopii – liczone od ostatniej zmiany', () => {
    expect(planReminder(on, null, { count: 2, lastChange: 98 * DAY_MS }, now)?.getTime()).toBe(105 * DAY_MS);
  });

  test('termin minął – za dobę', () => {
    const backup = { count: 3, lastChange: 50 * DAY_MS, at: 60 * DAY_MS };
    expect(planReminder(on, backup, { count: 5, lastChange: 70 * DAY_MS }, now)?.getTime()).toBe(101 * DAY_MS);
  });
});

describe('ustawienia i stan kopii', () => {
  test('domyślnie wyłączone, co tydzień; zapis i odczyt', () => {
    const store = memoryStore();
    expect(loadReminderSettings(store)).toEqual({ enabled: false, interval: 'week' });
    saveReminderSettings(store, { enabled: true, interval: 'month' });
    expect(loadReminderSettings(store)).toEqual({ enabled: true, interval: 'month' });
  });

  test('uszkodzone dane – wartości domyślne', () => {
    const store = memoryStore();
    store.setItemSync('shelfi.backupReminder', '{zepsute');
    store.setItemSync('shelfi.lastBackup', '"x"');
    expect(loadReminderSettings(store)).toEqual({ enabled: false, interval: 'week' });
    expect(loadBackupState(store)).toBeNull();
  });

  test('recordBackup zapamiętuje stan kolekcji i czas', () => {
    const store = memoryStore();
    const db = createTestDb();
    addAlbum(db, album('A'), 1000);
    recordBackup(store, db, 7000);
    expect(loadBackupState(store)).toEqual({ count: 1, lastChange: 1000, at: 7000 });
  });

  test('włączenie bez zgody na powiadomienia – zostaje wyłączone', async () => {
    const store = memoryStore();
    const result = await setReminderEnabled(store, true, async () => false);
    expect(result).toBe(false);
    expect(loadReminderSettings(store).enabled).toBe(false);
  });

  test('włączenie ze zgodą i wyłączenie (bez pytania o zgodę)', async () => {
    const store = memoryStore();
    const ask = jest.fn(async () => true);
    expect(await setReminderEnabled(store, true, ask)).toBe(true);
    expect(loadReminderSettings(store).enabled).toBe(true);
    expect(await setReminderEnabled(store, false, ask)).toBe(false);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(loadReminderSettings(store)).toEqual({ enabled: false, interval: 'week' });
  });
});

describe('syncReminder', () => {
  function fakeScheduler() {
    const calls: string[] = [];
    const scheduler: ReminderScheduler = {
      cancel: async () => void calls.push('cancel'),
      schedule: async (date) => void calls.push(`schedule:${date.getTime()}`),
    };
    return { scheduler, calls };
  }

  test('jest termin – anuluje poprzednie i planuje nowe', async () => {
    const { scheduler, calls } = fakeScheduler();
    await syncReminder(scheduler, new Date(5));
    expect(calls).toEqual(['cancel', 'schedule:5']);
  });

  test('brak terminu – tylko anuluje', async () => {
    const { scheduler, calls } = fakeScheduler();
    await syncReminder(scheduler, null);
    expect(calls).toEqual(['cancel']);
  });

  test('błąd planowania nie wychodzi na zewnątrz', async () => {
    await expect(
      syncReminder(
        {
          cancel: async () => {
            throw new Error('x');
          },
          schedule: async () => {},
        },
        new Date(5),
      ),
    ).resolves.toBeUndefined();
  });
});
