import type { ShelfDb } from '@/db/types';
import type { KeyValueStore } from '@/theme/themeStorage';

import { collectionStamp, type BackupState, type ReminderSettings } from './plan';

const SETTINGS_KEY = 'shelfi.backupReminder';
const BACKUP_KEY = 'shelfi.lastBackup';
const DEFAULTS: ReminderSettings = { enabled: false, interval: 'week' };

function readJson(store: KeyValueStore, key: string): unknown {
  try {
    const raw = store.getItemSync(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function loadReminderSettings(store: KeyValueStore): ReminderSettings {
  const v = readJson(store, SETTINGS_KEY) as Partial<ReminderSettings> | null;
  if (!v || typeof v !== 'object') return DEFAULTS;
  return {
    enabled: v.enabled === true,
    interval: v.interval === 'month' ? 'month' : 'week',
  };
}

export function saveReminderSettings(store: KeyValueStore, settings: ReminderSettings): void {
  store.setItemSync(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadBackupState(store: KeyValueStore): BackupState | null {
  const v = readJson(store, BACKUP_KEY) as Partial<BackupState> | null;
  if (!v || typeof v !== 'object') return null;
  const { count, lastChange, at } = v;
  return typeof count === 'number' && typeof lastChange === 'number' && typeof at === 'number'
    ? { count, lastChange, at }
    : null;
}

/** Po udanej kopii: zapamiętuje stan kolekcji, żeby przypomnienie wiedziało, czy od tej pory coś się zmieniło. */
export function recordBackup(store: KeyValueStore, db: ShelfDb, now: number = Date.now()): void {
  store.setItemSync(BACKUP_KEY, JSON.stringify({ ...collectionStamp(db), at: now }));
}

/**
 * Włącza albo wyłącza przypomnienie. Włączenie najpierw prosi o zgodę na powiadomienia; bez zgody zostaje
 * wyłączone. Zwraca stan po zmianie.
 */
export async function setReminderEnabled(
  store: KeyValueStore,
  enabled: boolean,
  requestPermission: () => Promise<boolean>,
): Promise<boolean> {
  const current = loadReminderSettings(store);
  const granted = enabled ? await requestPermission().catch(() => false) : false;
  saveReminderSettings(store, { ...current, enabled: enabled && granted });
  return enabled && granted;
}
