import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { Share } from 'react-native';

import LogsScreen from '@/app/logs';
import { appLog } from '@/log/log';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));

beforeEach(() => appLog.clear());

test('najnowszy wpis na górze; kopiowanie i udostępnianie całego dziennika', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  appLog.info('sieć', 'pierwszy');
  appLog.error('odsłuch', 'drugi');
  await render(<LogsScreen />);
  expect(screen.getAllByText(/^(pierwszy|drugi)$/).map((n) => n.props.children)).toEqual(['drugi', 'pierwszy']);
  await fireEvent.press(screen.getByRole('button', { name: /Kopiuj/ }));
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith(
    expect.stringMatching(/^Shelfi [\s\S]*pierwszy\n[\s\S]*drugi$/),
  );
  expect(screen.getByText('Skopiowano logi.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /Udostępnij/ }));
  expect(share).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('drugi') }));
});

test('czyszczenie usuwa wpisy i wyłącza przyciski', async () => {
  appLog.info('t', 'wpis');
  await render(<LogsScreen />);
  await fireEvent.press(screen.getByRole('button', { name: /Wyczyść/ }));
  expect(screen.queryByText('wpis')).toBeNull();
  expect(screen.getByText('Brak wpisów.')).toBeTruthy();
  expect(screen.getByRole('button', { name: /Kopiuj/ }).props.accessibilityState).toMatchObject({ disabled: true });
});
