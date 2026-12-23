import type { KeyValueStore } from '@/theme/themeStorage';

import { loadAutoBackupSettings, loadAutoBackupStatus, saveAutoBackupSettings, saveAutoBackupStatus } from '../settings';

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    getItemSync: (k) => data.get(k) ?? null,
    setItemSync: (k, v) => void data.set(k, v),
  } as KeyValueStore;
}

test('domyślnie wyłączona, codziennie, 5 kopii, bez folderu', () => {
  expect(loadAutoBackupSettings(memoryStore())).toEqual({ enabled: false, folderUri: null, interval: 'day', keep: 5, kind: 'full' });
});

test('zapis i odczyt ustawień; nieznane wartości wracają do domyślnych', () => {
  const store = memoryStore();
  saveAutoBackupSettings(store, { enabled: true, folderUri: 'content://x', interval: 'week', keep: 10, kind: 'short' });
  expect(loadAutoBackupSettings(store)).toEqual({ enabled: true, folderUri: 'content://x', interval: 'week', keep: 10, kind: 'short' });
  store.setItemSync('shelfi.autoBackup', JSON.stringify({ enabled: 'tak', interval: 'rok', keep: 7 }));
  expect(loadAutoBackupSettings(store)).toEqual({ enabled: false, folderUri: null, interval: 'day', keep: 5, kind: 'full' });
  store.setItemSync('shelfi.autoBackup', '{zepsute');
  expect(loadAutoBackupSettings(store).enabled).toBe(false);
});

test('status ostatniej kopii', () => {
  const store = memoryStore();
  expect(loadAutoBackupStatus(store)).toEqual({ lastAt: null, lastCount: null, error: null });
  saveAutoBackupStatus(store, { lastAt: 5, lastCount: 3, error: 'Brak dostępu' });
  expect(loadAutoBackupStatus(store)).toEqual({ lastAt: 5, lastCount: 3, error: 'Brak dostępu' });
});
