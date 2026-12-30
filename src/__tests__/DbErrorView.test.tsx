import { fireEvent, render, screen } from '@testing-library/react-native';

import { DbErrorView } from '@/db/DbErrorView';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

test('pokazuje błąd i pozwala udostępnić kopię sprzed aktualizacji', async () => {
  const share = jest.fn();
  await render(<DbErrorView message="Migracja padła" onShareSnapshot={share} />);
  expect(screen.getByText('Migracja padła')).toBeTruthy();
  await fireEvent.press(screen.getByText('Udostępnij kopię sprzed aktualizacji'));
  expect(share).toHaveBeenCalled();
});

test('bez kopii nie ma przycisku', async () => {
  await render(<DbErrorView message="Błąd" onShareSnapshot={null} />);
  expect(screen.queryByText('Udostępnij kopię sprzed aktualizacji')).toBeNull();
});

test('z ekranu błędu bazy można otworzyć logi', async () => {
  await render(<DbErrorView message="Błąd" onShareSnapshot={null} />);
  await fireEvent.press(screen.getByRole('button', { name: /Pokaż logi/ }));
  expect(screen.getByRole('button', { name: /Kopiuj/ })).toBeOnTheScreen();
});
