import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { AppErrorBoundary } from '@/errors/AppErrorBoundary';
import { FatalErrorOverlay } from '@/errors/FatalErrorOverlay';
import { showFatalError } from '@/errors/fatalError';
import { appLog } from '@/log/log';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

let broken = true;
function Screen() {
  if (broken) throw new Error('zepsuty ekran');
  return <Text>Działa</Text>;
}

beforeEach(() => {
  broken = true;
  appLog.clear();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('błąd rysowania: komunikat, wpis w logu i ponowna próba', async () => {
  await render(
    <AppErrorBoundary>
      <Screen />
    </AppErrorBoundary>,
  );
  expect(screen.getByText('Coś poszło nie tak')).toBeOnTheScreen();
  expect(screen.getByText('Error: zepsuty ekran')).toBeOnTheScreen();
  expect(appLog.entries()).toHaveLength(1);
  expect(appLog.entries()[0]).toMatchObject({ level: 'error', tag: 'ekran' });
  expect(appLog.entries()[0].text).toMatch(/^Error: zepsuty ekran/);
  broken = false;
  await fireEvent.press(screen.getByRole('button', { name: /Spróbuj ponownie/ }));
  expect(screen.getByText('Działa')).toBeOnTheScreen();
});

test('logi otwierają się w ekranie błędu i można z nich wrócić', async () => {
  await render(
    <AppErrorBoundary>
      <Screen />
    </AppErrorBoundary>,
  );
  await fireEvent.press(screen.getByRole('button', { name: /Pokaż logi/ }));
  expect(screen.getByRole('button', { name: /Kopiuj/ })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: /Zamknij logi/ }));
  expect(screen.getByText('Coś poszło nie tak')).toBeOnTheScreen();
});

test('rzucona wartość bez typu Error też daje ekran błędu', async () => {
  function Odd(): never {
    throw null;
  }
  await render(
    <AppErrorBoundary>
      <Odd />
    </AppErrorBoundary>,
  );
  expect(screen.getByText('Coś poszło nie tak')).toBeOnTheScreen();
});

test('błąd poza rysowaniem: okno na wierzchu, zamykane bez utraty ekranu pod spodem', async () => {
  expect(showFatalError(new Error('przed startem'))).toBe(false);
  await render(
    <>
      <Text>Formularz</Text>
      <FatalErrorOverlay />
    </>,
  );
  expect(screen.queryByText('Coś poszło nie tak')).toBeNull();
  let shown = false;
  await act(async () => {
    shown = showFatalError(new Error('bum'));
    showFatalError(new Error('kolejny'));
  });
  expect(shown).toBe(true);
  expect(screen.getByText('Error: bum')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: /Wróć do aplikacji/ }));
  expect(screen.queryByText('Coś poszło nie tak')).toBeNull();
  expect(screen.getByText('Formularz')).toBeOnTheScreen();
});
