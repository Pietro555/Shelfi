import type { BackupKind } from '@/backup/exportBackup';
import type { KeyValueStore } from '@/theme/themeStorage';

export type AutoBackupInterval = 'day' | 'week';
export const KEEP_CHOICES = [1, 3, 5, 10] as const;
export type KeepCount = (typeof KEEP_CHOICES)[number];

export interface AutoBackupSettings {
  enabled: boolean;
  /** Folder wybrany przez użytkownika (SAF, `content://…`); dostęp Android pamięta na stałe. */
  folderUri: string | null;
  interval: AutoBackupInterval;
  /** Ile ostatnich automatycznych kopii trzymać w folderze. */
  keep: KeepCount;
  /** Pełna (ze wszystkimi obrazami) albo skrócona (bez obrazów, które da się pobrać z internetu). */
  kind: BackupKind;
}

/** Wynik ostatniej automatycznej kopii – do pokazania w karcie. */
export interface AutoBackupStatus {
  lastAt: number | null;
  lastCount: number | null;
  /** Błąd ostatniej próby; `null` po udanej kopii. */
  error: string | null;
}

const SETTINGS_KEY = 'shelfi.autoBackup';
const STATUS_KEY = 'shelfi.autoBackupStatus';
const DEFAULTS: AutoBackupSettings = { enabled: false, folderUri: null, interval: 'day', keep: 5, kind: 'full' };

const listeners = new Set<() => void>();

/** Zmiana ustawień albo wyniku automatycznej kopii; zwraca funkcję wypisującą. */
export function onAutoBackupChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function readJson(store: KeyValueStore, key: string): Record<string, unknown> | null {
  try {
    const raw = store.getItemSync(key);
    const v: unknown = raw ? JSON.parse(raw) : null;
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function loadAutoBackupSettings(store: KeyValueStore): AutoBackupSettings {
  const v = readJson(store, SETTINGS_KEY);
  if (!v) return DEFAULTS;
  return {
    enabled: v.enabled === true,
    folderUri: typeof v.folderUri === 'string' ? v.folderUri : null,
    interval: v.interval === 'week' ? 'week' : 'day',
    keep: (KEEP_CHOICES as readonly unknown[]).includes(v.keep) ? (v.keep as KeepCount) : DEFAULTS.keep,
    kind: v.kind === 'short' ? 'short' : 'full',
  };
}

export function saveAutoBackupSettings(store: KeyValueStore, settings: AutoBackupSettings): void {
  store.setItemSync(SETTINGS_KEY, JSON.stringify(settings));
  listeners.forEach((l) => l());
}

export function loadAutoBackupStatus(store: KeyValueStore): AutoBackupStatus {
  const v = readJson(store, STATUS_KEY);
  const num = (x: unknown) => (typeof x === 'number' ? x : null);
  return {
    lastAt: num(v?.lastAt),
    lastCount: num(v?.lastCount),
    error: typeof v?.error === 'string' ? v.error : null,
  };
}

export function saveAutoBackupStatus(store: KeyValueStore, status: AutoBackupStatus): void {
  store.setItemSync(STATUS_KEY, JSON.stringify(status));
  listeners.forEach((l) => l());
}

const PENDING_KEY = 'shelfi.autoBackupPending';

/** Kopia w trakcie zapisu; zostaje w pamięci telefonu, gdy system zamknie aplikację przed końcem. */
export interface PendingBackup {
  folderUri: string;
  name: string;
}

export function loadPendingBackup(store: KeyValueStore): PendingBackup | null {
  const v = readJson(store, PENDING_KEY);
  return typeof v?.folderUri === 'string' && typeof v.name === 'string'
    ? { folderUri: v.folderUri, name: v.name }
    : null;
}

export function savePendingBackup(store: KeyValueStore, pending: PendingBackup | null): void {
  store.setItemSync(PENDING_KEY, JSON.stringify(pending));
}
