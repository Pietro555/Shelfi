import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { AutoBackupCard } from '@/autoBackup/AutoBackupCard';
import { loadAutoBackupSettings, saveAutoBackupSettings, saveAutoBackupStatus } from '@/autoBackup/settings';
import type { KeyValueStore } from '@/theme/themeStorage';

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) };
}

const FOLDER = 'content://com.android.externalstorage.documents/tree/primary%3ADownload%2FShelfi';
const toggle = () => screen.getByRole('switch', { name: 'Automatyczna kopia' });

test('włączenie prosi o folder, zapisuje ustawienia i od razu robi kopię', async () => {
  const store = memoryStore();
  const pickFolder = jest.fn(async () => FOLDER);
  const runNow = jest.fn(async () => {
    saveAutoBackupStatus(store, { lastAt: new Date(2026, 11, 14, 18, 30).getTime(), lastCount: 7, error: null });
    return { kind: 'done' as const, count: 7, at: 0 };
  });
  await render(<AutoBackupCard store={store} pickFolder={pickFolder} runNow={runNow} />);

  await act(async () => {
    fireEvent(toggle(), 'valueChange', true);
  });

  expect(pickFolder).toHaveBeenCalledTimes(1);
  expect(runNow).toHaveBeenCalledTimes(1);
  expect(loadAutoBackupSettings(store)).toEqual({ enabled: true, folderUri: FOLDER, interval: 'day', keep: 5, kind: 'full' });
  expect(screen.getByText('Download/Shelfi')).toBeTruthy();
  expect(screen.getByText('Ostatnia kopia: 14.12.2026, 18:30, płyty: 7.')).toBeTruthy();
  expect(screen.getByText('Kopia zapisana. Płyty w kopii: 7.')).toBeTruthy();
});

test('anulowanie wyboru folderu zostawia wyłączoną', async () => {
  const store = memoryStore();
  const runNow = jest.fn();
  await render(<AutoBackupCard store={store} pickFolder={async () => null} runNow={runNow} />);
  await act(async () => {
    fireEvent(toggle(), 'valueChange', true);
  });
  expect(toggle().props.value).toBe(false);
  expect(loadAutoBackupSettings(store).enabled).toBe(false);
  expect(runNow).not.toHaveBeenCalled();
});

test('wybór okresu i liczby kopii zapisuje ustawienia', async () => {
  const store = memoryStore();
  saveAutoBackupSettings(store, { enabled: true, folderUri: FOLDER, interval: 'day', keep: 5, kind: 'full' });
  await render(<AutoBackupCard store={store} pickFolder={jest.fn()} runNow={jest.fn()} />);

  await fireEvent.press(screen.getByRole('radio', { name: 'Co tydzień' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Trzymaj kopii: 10' }));

  expect(loadAutoBackupSettings(store)).toMatchObject({ interval: 'week', keep: 10 });
  expect(screen.getByRole('radio', { name: 'Trzymaj kopii: 10' }).props.accessibilityState).toMatchObject({
    checked: true,
  });
  expect(screen.getByText('Jeszcze nie było automatycznej kopii.')).toBeTruthy();
});

test('błąd ostatniej kopii widać w karcie; zmiana folderu ponawia kopię', async () => {
  const store = memoryStore();
  saveAutoBackupSettings(store, { enabled: true, folderUri: FOLDER, interval: 'day', keep: 5, kind: 'full' });
  saveAutoBackupStatus(store, { lastAt: null, lastCount: null, error: 'Brak dostępu do folderu kopii. Wybierz go ponownie.' });
  const runNow = jest.fn(async () => {
    saveAutoBackupStatus(store, { lastAt: 1, lastCount: 2, error: null });
    return { kind: 'done' as const, count: 2, at: 1 };
  });
  const other = 'content://com.android.externalstorage.documents/tree/primary%3ADocuments';
  await render(<AutoBackupCard store={store} pickFolder={async () => other} runNow={runNow} />);
  expect(screen.getByText('Brak dostępu do folderu kopii. Wybierz go ponownie.')).toBeTruthy();

  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Zmień folder' }));
  });

  expect(loadAutoBackupSettings(store).folderUri).toBe(other);
  expect(runNow).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Brak dostępu do folderu kopii. Wybierz go ponownie.')).toBeNull();
  expect(screen.getByText('Documents')).toBeTruthy();
});

test('„Zrób kopię teraz” pokazuje błąd pod przyciskiem', async () => {
  const store = memoryStore();
  saveAutoBackupSettings(store, { enabled: true, folderUri: FOLDER, interval: 'day', keep: 5, kind: 'full' });
  const runNow = jest.fn(async () => ({ kind: 'error' as const, message: 'Nie udało się zapisać kopii: brak miejsca' }));
  await render(<AutoBackupCard store={store} pickFolder={jest.fn()} runNow={runNow} />);
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Zrób kopię teraz' }));
  });
  expect(screen.getByText('Nie udało się zapisać kopii: brak miejsca')).toBeTruthy();
});

test('rodzaj kopii: skrócona tylko zapisuje wybór, powrót do pełnej od razu robi pełną kopię', async () => {
  const store = memoryStore();
  saveAutoBackupSettings(store, { enabled: true, folderUri: FOLDER, interval: 'day', keep: 5, kind: 'full' });
  const runNow = jest.fn(async () => ({ kind: 'done' as const, count: 3, at: 1 }));
  await render(<AutoBackupCard store={store} pickFolder={jest.fn()} runNow={runNow} />);

  await fireEvent.press(screen.getByRole('radio', { name: 'Rodzaj kopii: Skrócona' }));
  expect(loadAutoBackupSettings(store).kind).toBe('short');
  expect(screen.getByText(/bez obrazów, które da się pobrać z internetu/)).toBeTruthy();
  expect(runNow).not.toHaveBeenCalled();

  await act(async () => {
    await fireEvent.press(screen.getByRole('radio', { name: 'Rodzaj kopii: Pełna' }));
  });
  expect(loadAutoBackupSettings(store).kind).toBe('full');
  expect(runNow).toHaveBeenCalledTimes(1);
});
