import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { UpdateCheckResult } from '@/update/updateCheck';
import { UpdateCard } from '@/update/UpdateCard';
import { setUpdate } from '@/update/updateState';

const URL = 'https://example.test/shelfi-9.0.0.apk';

afterEach(() => setUpdate(null));

test('dostępna wersja – „Pobierz” otwiera link do APK', async () => {
  setUpdate({ version: '9.0.0', url: URL });
  const openUrl = jest.fn();
  await render(<UpdateCard check={jest.fn()} openUrl={openUrl} />);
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
