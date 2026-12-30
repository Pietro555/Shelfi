import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { AutoBackupErrorBanner } from '@/autoBackup/AutoBackupErrorBanner';
import { loadAutoBackupSettings, saveAutoBackupSettings, saveAutoBackupStatus } from '@/autoBackup/settings';
import type { KeyValueStore } from '@/settings/kvStore';

const TITLE = 'Automatyczna kopia nie działa';
const failed = { lastAt: null, lastCount: null, error: 'Brak dostępu do folderu kopii.' };

function setup(enabled = true): KeyValueStore {
  const data = new Map<string, string>();
  const store: KeyValueStore = { getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) };
  saveAutoBackupSettings(store, { ...loadAutoBackupSettings(store), enabled, folderUri: 'content://tree/kopie' });
  return store;
}

test('pojawia się po nieudanej kopii w tle, otwiera kopię zapasową i znika po udanej', async () => {
  const store = setup();
  const onPress = jest.fn();
  await render(<AutoBackupErrorBanner store={store} onPress={onPress} />);
  expect(screen.queryByText(TITLE)).toBeNull();
  await act(async () => saveAutoBackupStatus(store, failed));
  expect(screen.getByText(TITLE)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: `${TITLE}. ${failed.error}` }));
  expect(onPress).toHaveBeenCalled();
  await act(async () => saveAutoBackupStatus(store, { lastAt: 1, lastCount: 2, error: null }));
  expect(screen.queryByText(TITLE)).toBeNull();
});

test('przy wyłączonej automatycznej kopii i bez magazynu nic nie pokazuje', async () => {
  const store = setup(false);
  saveAutoBackupStatus(store, failed);
  await render(
    <>
      <AutoBackupErrorBanner store={store} onPress={jest.fn()} />
      <AutoBackupErrorBanner store={null} onPress={jest.fn()} />
    </>,
  );
  expect(screen.queryByText(TITLE)).toBeNull();
});

test('wyłączenie automatycznej kopii chowa pasek', async () => {
  const store = setup();
  saveAutoBackupStatus(store, failed);
  await render(<AutoBackupErrorBanner store={store} onPress={jest.fn()} />);
  expect(screen.getByText(TITLE)).toBeOnTheScreen();
  await act(async () => saveAutoBackupSettings(store, { ...loadAutoBackupSettings(store), enabled: false }));
  expect(screen.queryByText(TITLE)).toBeNull();
});
