import { fireEvent, render, screen } from '@testing-library/react-native';

// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import { router } from 'expo-router';
import SettingsScreen from '@/app/settings';
import { APP_VERSION } from '@/appVersion';
import { isOfflineMode, resetOfflineModeCache } from '@/offline/offlineMode';
import { ThemeProvider } from '@/theme/ThemeProvider';
import type { KeyValueStore } from '@/theme/themeStorage';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  Stack: { Screen: () => null },
}));

jest.mock('expo-sqlite/kv-store', () => {
  const data: Record<string, string> = {};
  return {
    Storage: {
      getItemSync: (k: string) => data[k] ?? null,
      setItemSync: (k: string, v: string) => void (data[k] = v),
    },
  };
});

jest.mock('@/db/DbProvider', () => ({ useDb: () => ({}) }));
// Przypomnienie ma własne testy (ReminderSettingsCard); tu bez powiadomień i magazynu.
jest.mock('@/backupReminder/notifications', () => ({
  refreshBackupReminder: jest.fn(),
  requestNotificationPermission: jest.fn(),
}));
jest.mock('@/backupReminder/reminderStore', () => ({ reminderStore: () => null }));

function setup(initial?: string) {
  const data: Record<string, string> = initial ? { 'shelfi.theme': initial } : {};
  const store: KeyValueStore = { getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) };
  return {
    data,
    ui: (
      <ThemeProvider store={store}>
        <SettingsScreen />
      </ThemeProvider>
    ),
  };
}

test('pokazuje 4 motywy z zaznaczonym bieżącym', async () => {
  const { ui } = setup('pink');
  await render(ui);
  for (const label of ['Automatyczny', 'Jasny', 'Ciemny', 'Różowy']) {
    expect(screen.getByRole('radio', { name: label })).toBeTruthy();
  }
  expect(screen.getByRole('radio', { name: 'Różowy' }).props.accessibilityState).toMatchObject({ checked: true });
  expect(screen.getByRole('radio', { name: 'Jasny' }).props.accessibilityState).toMatchObject({ checked: false });
});

test('wybór „Ciemny” zapisuje motyw', async () => {
  const { ui, data } = setup();
  await render(ui);
  await fireEvent.press(screen.getByRole('radio', { name: 'Ciemny' }));
  expect(data['shelfi.theme']).toBe('dark');
  expect(screen.getByRole('radio', { name: 'Ciemny' }).props.accessibilityState).toMatchObject({ checked: true });
});

test('przejście do kopii zapasowej i numer wersji', async () => {
  const { ui } = setup();
  await render(ui);
  await fireEvent.press(screen.getByRole('button', { name: 'Kopia zapasowa' }));
  expect(router.push).toHaveBeenCalledWith('/backup');
  expect(screen.getByText(`Shelfi, wersja ${APP_VERSION}`)).toBeTruthy();
});

test('przejście do uzupełniania danych płyt (zdjęcia, gatunki, linki)', async () => {
  const { ui } = setup();
  await render(ui);
  await fireEvent.press(screen.getByRole('button', { name: 'Uzupełnij dane płyt' }));
  expect(router.push).toHaveBeenCalledWith('/enrich');
});

test('sekcja „O aplikacji”: prawa autorskie, wersja i źródła danych', async () => {
  const { ui } = setup();
  await render(ui);
  expect(screen.getByText('O aplikacji')).toBeOnTheScreen();
  expect(screen.getByText('© 2026 Sebastian Pietrowcow. Wszelkie prawa zastrzeżone.')).toBeOnTheScreen();
  expect(screen.getByText(/MusicBrainz/)).toBeOnTheScreen();
  expect(screen.getByText(/Wikipedia \(CC BY-SA\)/)).toBeOnTheScreen();
});

test('wiersz „Statystyki” otwiera ekran statystyk', async () => {
  const { ui } = setup();
  await render(ui);
  await fireEvent.press(screen.getByLabelText('Statystyki'));
  expect(router.push).toHaveBeenCalledWith('/stats');
});

test('wiersz „Pamięć” otwiera ekran pamięci', async () => {
  const { ui } = setup();
  await render(ui);
  await fireEvent.press(screen.getByLabelText('Pamięć'));
  expect(router.push).toHaveBeenCalledWith('/storage');
});

test('widok półki: domyślnie Podstawowy, wybór „Półka z grzbietami” zapisuje się na telefonie', async () => {
  const { Storage } = jest.requireMock('expo-sqlite/kv-store');
  const { ui } = setup();
  await render(ui);
  expect(screen.getByRole('radio', { name: 'Podstawowy' }).props.accessibilityState).toMatchObject({ checked: true });
  await fireEvent.press(screen.getByRole('radio', { name: 'Półka z grzbietami' }));
  expect(Storage.getItemSync('shelfi.shelfStyle')).toBe('spines');
  expect(screen.getByRole('radio', { name: 'Półka z grzbietami' }).props.accessibilityState).toMatchObject({
    checked: true,
  });
  expect(screen.getByRole('radio', { name: 'Podstawowy' }).props.accessibilityState).toMatchObject({ checked: false });
});

test('dźwięki: domyślnie „Tylko skaner”, wybór „Wszystkie” zaznacza się od razu', async () => {
  const { ui } = setup();
  await render(ui);
  expect(screen.getByRole('radio', { name: 'Dźwięki: Tylko skaner' }).props.accessibilityState).toMatchObject({
    checked: true,
  });
  await fireEvent.press(screen.getByRole('radio', { name: 'Dźwięki: Wszystkie' }));
  expect(screen.getByRole('radio', { name: 'Dźwięki: Wszystkie' }).props.accessibilityState).toMatchObject({
    checked: true,
  });
});

test('przełącznik „Tryb offline” zapisuje ustawienie i od razu blokuje sieć', async () => {
  resetOfflineModeCache();
  const { ui } = setup();
  await render(ui);
  const toggle = screen.getByRole('switch', { name: 'Tryb offline' });
  expect(toggle.props.value).toBe(false);
  await fireEvent(toggle, 'valueChange', true);
  expect(screen.getByRole('switch', { name: 'Tryb offline' }).props.value).toBe(true);
  expect(isOfflineMode()).toBe(true);
  expect(screen.getByText(/nie łączy się z internetem/)).toBeTruthy();
  await fireEvent(screen.getByRole('switch', { name: 'Tryb offline' }), 'valueChange', false);
  expect(isOfflineMode()).toBe(false);
});

test('siedem stuknięć w wersję włącza tryb deweloperski', async () => {
  const { Storage } = jest.requireMock('expo-sqlite/kv-store');
  const { ui } = setup();
  await render(ui);
  const version = screen.getByText(`Shelfi, wersja ${APP_VERSION}`);
  for (let i = 0; i < 6; i++) await fireEvent.press(version);
  expect(Storage.getItemSync('shelfi.devMode')).toBeNull();
  await fireEvent.press(version);
  expect(Storage.getItemSync('shelfi.devMode')).toBe('on');
  expect(screen.getByText(/Tryb deweloperski jest włączony/)).toBeTruthy();
});
