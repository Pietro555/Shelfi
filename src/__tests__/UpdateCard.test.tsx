import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ApkInstallError, type ApkInstaller } from '@/update/apkInstall';
import type { UpdateCheckResult } from '@/update/updateCheck';
import { UpdateCard } from '@/update/UpdateCard';
import { setUpdate } from '@/update/updateState';
import { resetOfflineModeCache, setOfflineMode } from '@/offline/offlineMode';

const URL = 'https://example.test/shelfi-9.0.0.apk';

afterEach(() => setUpdate(null));

test('dostępna wersja – „Pobierz” otwiera link do APK', async () => {
  setUpdate({ version: '9.0.0', url: URL });
  const openUrl = jest.fn();
  await render(<UpdateCard check={jest.fn()} openUrl={openUrl} installerFor={() => null} />);
  expect(screen.getByText('Dostępna wersja 9.0.0')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Pobierz wersję 9.0.0' }));
  expect(openUrl).toHaveBeenCalledWith(URL);
});

test('ręczne sprawdzenie – najnowsza wersja', async () => {
  const check = jest.fn().mockResolvedValue({ status: 'none' });
  await render(<UpdateCard check={check} openUrl={jest.fn()} />);
  expect(screen.queryByText(/Dostępna wersja/)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Sprawdź aktualizacje' }));
  expect(check).toHaveBeenCalled();
  expect(await screen.findByText('Masz najnowszą wersję')).toBeTruthy();
});

test('ręczne sprawdzenie – znaleziona wersja pojawia się na karcie', async () => {
  const check = jest.fn().mockResolvedValue({ status: 'available', release: { version: '9.0.0', url: URL } });
  await render(<UpdateCard check={check} openUrl={jest.fn()} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Sprawdź aktualizacje' }));
  expect(await screen.findByText('Dostępna wersja 9.0.0')).toBeTruthy();
});

test('ręczne sprawdzenie – błąd', async () => {
  const check = jest.fn().mockResolvedValue({ status: 'error' });
  await render(<UpdateCard check={check} openUrl={jest.fn()} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Sprawdź aktualizacje' }));
  expect(await screen.findByText('Nie udało się sprawdzić. Spróbuj później.')).toBeTruthy();
});

test('w trakcie sprawdzania przycisk jest wyłączony', async () => {
  let resolve!: (r: UpdateCheckResult) => void;
  const check = jest.fn(() => new Promise<UpdateCheckResult>((r) => (resolve = r)));
  await render(<UpdateCard check={check} openUrl={jest.fn()} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Sprawdź aktualizacje' }));
  const busy = screen.getByRole('button', { name: 'Sprawdzam…' });
  expect(busy.props.accessibilityState).toMatchObject({ disabled: true });
  await act(async () => resolve({ status: 'none' }));
  expect(screen.getByRole('button', { name: 'Sprawdź aktualizacje' })).toBeTruthy();
});

describe('instalacja z aplikacji', () => {
  const fakeInstaller = (impl: ApkInstaller['downloadAndInstall']): ApkInstaller => ({
    downloadAndInstall: jest.fn(impl),
  });

  test('„Pobierz i zainstaluj” pobiera z postępem i otwiera instalator', async () => {
    setUpdate({ version: '9.0.0', url: URL });
    let progress!: (p: number | null) => void;
    let finish!: () => void;
    const installer = fakeInstaller((_r, onProgress) => {
      progress = onProgress;
      return new Promise<void>((r) => (finish = r));
    });
    const openUrl = jest.fn();
    await render(<UpdateCard check={jest.fn()} openUrl={openUrl} installerFor={() => installer} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Pobierz i zainstaluj wersję 9.0.0' }));
    expect(installer.downloadAndInstall).toHaveBeenCalledWith({ version: '9.0.0', url: URL }, expect.any(Function));
    await act(async () => progress(0.5));
    expect(screen.getByText('Pobieram… 50%')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pobieram…' }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await act(async () => progress(null));
    expect(screen.getByText('Pobieram…')).toBeTruthy();
    await act(async () => finish());
    expect(screen.getByText(/Otwarto instalator Androida/)).toBeTruthy();
    expect(openUrl).not.toHaveBeenCalled();
  });

  test('błąd pobierania: komunikat i zapasowy przycisk przeglądarki', async () => {
    setUpdate({ version: '9.0.0', url: URL });
    const installer = fakeInstaller(() => Promise.reject(new ApkInstallError('download', new Error('404'))));
    const openUrl = jest.fn();
    await render(<UpdateCard check={jest.fn()} openUrl={openUrl} installerFor={() => installer} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Pobierz i zainstaluj wersję 9.0.0' }));
    expect(
      await screen.findByText('Nie udało się pobrać pliku. Sprawdź internet albo pobierz w przeglądarce.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Pobierz w przeglądarce' }));
    expect(openUrl).toHaveBeenCalledWith(URL);
  });

  test('błąd instalatora: osobny komunikat', async () => {
    setUpdate({ version: '9.0.0', url: URL });
    const installer = fakeInstaller(() => Promise.reject(new ApkInstallError('install', new Error('x'))));
    await render(<UpdateCard check={jest.fn()} openUrl={jest.fn()} installerFor={() => installer} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Pobierz i zainstaluj wersję 9.0.0' }));
    expect(
      await screen.findByText(
        'Nie udało się otworzyć instalatora. Spróbuj ponownie (plik jest już pobrany) albo pobierz go w przeglądarce.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pobierz w przeglądarce' })).toBeTruthy();
  });

  test('bez instalatora (Expo Go) zostaje „Pobierz” przez przeglądarkę', async () => {
    setUpdate({ version: '9.0.0', url: URL });
    await render(<UpdateCard check={jest.fn()} openUrl={jest.fn()} installerFor={() => null} />);
    expect(screen.getByRole('button', { name: 'Pobierz wersję 9.0.0' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /zainstaluj/ })).toBeNull();
  });
});

test('tryb offline: sprawdzenie nie łączy się z GitHubem i mówi o trybie offline', async () => {
  setOfflineMode(true, null);
  try {
    const check = jest.fn();
    await render(<UpdateCard check={check} openUrl={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sprawdź aktualizacje' }));
    expect(check).not.toHaveBeenCalled();
    expect(screen.getByText(/Tryb offline jest włączony/)).toBeTruthy();
  } finally {
    setOfflineMode(false, null);
    resetOfflineModeCache();
  }
});

test('wariant testowy – bez aktualizacji, tylko informacja', async () => {
  setUpdate({ version: '9.0.0', url: URL });
  await render(<UpdateCard check={jest.fn()} openUrl={jest.fn()} testVariant />);
  expect(screen.getByText(/Wersja testowa/)).toBeTruthy();
  expect(screen.queryByText(/Dostępna wersja/)).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
});
