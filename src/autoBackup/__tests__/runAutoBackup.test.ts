import { loadBackupState } from '@/backupReminder/reminderStorage';
import { createTestDb } from '@/db/testing/testDb';
import { appLog } from '@/log/log';
import { addAlbum } from '@/shelf/repository';
import type { KeyValueStore } from '@/theme/themeStorage';

import { runAutoBackup, type AutoBackupFolder } from '../runAutoBackup';
import {
  loadAutoBackupStatus,
  loadPendingBackup,
  saveAutoBackupSettings,
  type AutoBackupSettings,
} from '../settings';

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) };
}

interface FakeFile {
  name: string;
  deleted: boolean;
}

function fakeFolder(existing: string[]) {
  const files: FakeFile[] = existing.map((name) => ({ name, deleted: false }));
  const folder: AutoBackupFolder<FakeFile> = {
    createFile: (name) => {
      const f = { name, deleted: false };
      files.push(f);
      return f;
    },
    list: () =>
      files
        .filter((f) => !f.deleted)
        .map((f) => ({
          name: f.name,
          delete: () => {
            f.deleted = true;
          },
        })),
  };
  return { folder, names: () => files.filter((f) => !f.deleted).map((f) => f.name).sort() };
}

const settings: AutoBackupSettings = { enabled: true, folderUri: 'content://tree/kopie', interval: 'day', keep: 1, kind: 'full' };
const now = new Date(2026, 11, 14, 18, 30);

function setup(existing: string[] = []) {
  const db = createTestDb();
  addAlbum(db, { source: 'MANUAL', title: 'A', artists: [{ artist: { name: 'X' } }], tracks: [] }, 100);
  const store = memoryStore();
  saveAutoBackupSettings(store, settings);
  const { folder, names } = fakeFolder(existing);
  const openFolder = jest.fn(() => folder);
  const fill = jest.fn(async () => 1);
  return { db, store, names, deps: { db, store, openFolder, nameOf: (f: FakeFile) => f.name, fill, now: () => now } };
}

test('robi kopię w wybranym folderze, rotuje stare i zapamiętuje stan', async () => {
  const { deps, names, store, db } = setup([
    'shelfi-auto-2026-12-10-1000.json',
    'shelfi-auto-2026-12-12-1000.json',
    'shelfi-kopia-2026-12-01.json',
  ]);
  const result = await runAutoBackup(deps);

  expect(result).toEqual({ kind: 'done', count: 1, at: now.getTime() });
  expect(deps.openFolder).toHaveBeenCalledWith('content://tree/kopie');
  expect(names()).toEqual([
    'shelfi-auto-2026-12-14-1830.json',
    'shelfi-kopia-2026-12-01.json',
  ]);
  expect(loadAutoBackupStatus(store)).toEqual({ lastAt: now.getTime(), lastCount: 1, error: null });
  expect(loadBackupState(store)).toMatchObject({ count: 1, at: now.getTime() });
  expect(deps.fill).toHaveBeenCalledWith(db, expect.objectContaining({ name: 'shelfi-auto-2026-12-14-1830.json' }), now, 'full');
});

test('bez zmian od ostatniej kopii – pomija; „Zrób kopię teraz” (force) robi mimo to', async () => {
  const { deps } = setup();
  await runAutoBackup(deps);
  expect(await runAutoBackup(deps)).toEqual({ kind: 'skipped' });
  expect(await runAutoBackup(deps, { force: true })).toMatchObject({ kind: 'done' });
  expect(deps.fill).toHaveBeenCalledTimes(2);
});

test('wyłączona albo bez folderu – nic, także z force bez folderu', async () => {
  const { deps, store } = setup();
  saveAutoBackupSettings(store, { ...settings, enabled: false });
  expect(await runAutoBackup(deps)).toEqual({ kind: 'skipped' });
  saveAutoBackupSettings(store, { ...settings, folderUri: null });
  expect(await runAutoBackup(deps, { force: true })).toEqual({ kind: 'skipped' });
  expect(deps.fill).not.toHaveBeenCalled();
});

test('błąd zapisu: status z komunikatem, stan kopii bez zmian, stare kopie nietknięte', async () => {
  const { deps, store, names } = setup(['shelfi-auto-2026-12-10-1000.json', 'shelfi-auto-2026-12-12-1000.json']);
  deps.fill.mockRejectedValueOnce(new Error('No space left'));
  const result = await runAutoBackup(deps);

  expect(result).toEqual({ kind: 'error', message: 'Nie udało się zapisać kopii: No space left' });
  expect(loadAutoBackupStatus(store).error).toBe('Nie udało się zapisać kopii: No space left');
  expect(loadBackupState(store)).toBeNull();
  expect(names()).toContain('shelfi-auto-2026-12-10-1000.json');
});

test('brak dostępu do folderu: prośba o ponowny wybór', async () => {
  const { deps, store } = setup();
  deps.openFolder.mockImplementation(() => {
    throw new Error('java.lang.SecurityException: Permission Denial');
  });
  const result = await runAutoBackup(deps);
  expect(result).toEqual({ kind: 'error', message: 'Brak dostępu do folderu kopii. Wybierz go ponownie.' });
  expect(loadAutoBackupStatus(store).error).toBe('Brak dostępu do folderu kopii. Wybierz go ponownie.');
  const logged = appLog.entries().at(-1);
  expect(logged).toMatchObject({ level: 'error', tag: 'kopia' });
  // W dzienniku jest pierwotna treść błędu, nie wersja uproszczona.
  expect(logged?.text).not.toContain('Wybierz go ponownie');
});

test('jedna kopia naraz', async () => {
  const { deps } = setup();
  let release!: () => void;
  deps.fill.mockImplementationOnce(() => new Promise<number>((r) => (release = () => r(1))));
  const first = runAutoBackup(deps, { force: true });
  expect(await runAutoBackup(deps, { force: true })).toEqual({ kind: 'busy' });
  release();
  expect(await first).toMatchObject({ kind: 'done' });
});

test('nieudane usuwanie starej kopii nie psuje wyniku', async () => {
  const { deps } = setup();
  const folder: AutoBackupFolder<FakeFile> = {
    createFile: (name) => ({ name, deleted: false }),
    list: () =>
      ['a', 'b', 'c'].map((d) => ({
        name: `shelfi-auto-2026-12-0${d === 'a' ? 1 : d === 'b' ? 2 : 3}-1000.json`,
        delete: () => {
          throw new Error('nie wolno');
        },
      })),
  };
  deps.openFolder.mockReturnValue(folder as never);
  expect(await runAutoBackup(deps)).toMatchObject({ kind: 'done' });
});

test('skrócona kopia ma własną nazwę i nie usuwa pełnej', async () => {
  const { deps, db, store, names } = setup([
    'shelfi-auto-2026-12-10-1000.json',
    'shelfi-auto-2026-12-11-1000-skrocona.json',
  ]);
  saveAutoBackupSettings(store, { ...settings, kind: 'short' });
  await runAutoBackup(deps);
  expect(deps.fill).toHaveBeenCalledWith(db, expect.anything(), now, 'short');
  expect(names()).toEqual(['shelfi-auto-2026-12-10-1000.json', 'shelfi-auto-2026-12-14-1830-skrocona.json']);
});

test('kopia przerwana zamknięciem aplikacji jest usuwana przy następnej, a dobre zostają', async () => {
  const { deps, store, names } = setup(['shelfi-auto-2026-12-12-1000.json']);
  // Aplikacja ginie w trakcie zapisu: obietnica nigdy się nie kończy, więc następny start to nowy moduł.
  deps.fill.mockImplementationOnce(() => new Promise<number>(() => {}));
  void runAutoBackup(deps);
  expect(loadPendingBackup(store)).toMatchObject({ name: 'shelfi-auto-2026-12-14-1830.json' });

  let restarted!: typeof runAutoBackup;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- świeży moduł jak po ponownym uruchomieniu
    restarted = require('../runAutoBackup').runAutoBackup;
  });
  saveAutoBackupSettings(store, { ...settings, keep: 3 });
  const later = new Date(2026, 11, 15, 9, 0);
  expect(await restarted({ ...deps, now: () => later })).toMatchObject({ kind: 'done' });
  expect(names()).toEqual(['shelfi-auto-2026-12-12-1000.json', 'shelfi-auto-2026-12-15-0900.json']);
  expect(loadPendingBackup(store)).toBeNull();
});
