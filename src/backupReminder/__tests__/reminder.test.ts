import { createTestDb } from '@/db/testing/testDb';
import { addAlbum, deleteAlbum, updateAlbum } from '@/shelf/repository';
import type { KeyValueStore } from '@/theme/themeStorage';

import { collectionStamp, planReminder } from '../plan';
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
    expect(collectionStamp(db)).toEqual({ count: 0, firstChange: 0, lastChange: 0 });
    const id = addAlbum(db, album('A'), 1000);
    addAlbum(db, album('B'), 2000);
    expect(collectionStamp(db)).toEqual({ count: 2, firstChange: 1000, lastChange: 2000 });
    updateAlbum(db, id, { title: 'A2', year: null, label: null, notes: null, format: 'CD' }, 5000);
    expect(collectionStamp(db)).toEqual({ count: 2, firstChange: 1000, lastChange: 5000 });
    deleteAlbum(db, id);
    expect(collectionStamp(db).count).toBe(1);
  });
});

describe('planReminder', () => {
  // Czas lokalny: przypomnienie przychodzi o 18:00 w dniu terminu.
  const at = (day: number, hour = 12, minute = 0) => new Date(2026, 0, day, hour, minute).getTime();
  const evening = (day: number) => new Date(2026, 0, day, 18).getTime();
  const now = at(20);
  const on = { enabled: true, interval: 'week' as const };
  const stamp = (count: number, firstChange: number, lastChange: number) => ({ count, firstChange, lastChange });

  test('wyłączone albo pusta półka – brak przypomnienia', () => {
    expect(planReminder({ ...on, enabled: false }, null, stamp(3, at(1), at(1)), now)).toBeNull();
    expect(planReminder(on, null, stamp(0, 0, 0), now)).toBeNull();
  });

  test('brak zmian od kopii – brak przypomnienia', () => {
    const backup = { count: 3, lastChange: at(10), at: at(19) };
    expect(planReminder(on, backup, stamp(3, at(1), at(10)), now)).toBeNull();
  });

  test('zmiana od kopii – tydzień albo 30 dni po kopii, o 18:00', () => {
    const backup = { count: 3, lastChange: at(10), at: at(19, 9) };
    const s = stamp(4, at(1), at(19, 10));
    expect(planReminder(on, backup, s, now)?.getTime()).toBe(evening(26));
    expect(planReminder({ ...on, interval: 'month' }, backup, s, now)?.getTime()).toBe(evening(49));
  });

  test('edycja bez zmiany liczby płyt też się liczy', () => {
    const backup = { count: 3, lastChange: at(10), at: at(19) };
    expect(planReminder(on, backup, stamp(3, at(1), at(19, 15)), now)).not.toBeNull();
  });

  test('nigdy nie było kopii – liczone od pierwszej płyty, nie od ostatniej zmiany', () => {
    expect(planReminder(on, null, stamp(2, at(17), at(19)), now)?.getTime()).toBe(evening(24));
  });

  test('termin minął – najbliższe 18:00 co najmniej za godzinę, ten sam wynik przy każdym przeliczeniu', () => {
    const backup = { count: 3, lastChange: at(1), at: at(2) };
    const s = stamp(5, at(1), at(3));
    expect(planReminder(on, backup, s, at(20, 12))?.getTime()).toBe(evening(20));
    expect(planReminder(on, backup, s, at(20, 16))?.getTime()).toBe(evening(20));
    expect(planReminder(on, backup, s, at(20, 17, 30))?.getTime()).toBe(evening(21));
    expect(planReminder(on, backup, s, at(20, 20))?.getTime()).toBe(evening(21));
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
