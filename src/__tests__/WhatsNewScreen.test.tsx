import { fireEvent, render, screen } from '@testing-library/react-native';

// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import { router } from 'expo-router';
import WhatsNewScreen from '@/app/whats-new';
import { APP_VERSION } from '@/appVersion';
import { fetchReleaseNotes } from '@/whatsNew/releaseNotes';
import { runWhatsNewOnStart } from '@/whatsNew/startup';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock('@/whatsNew/releaseNotes', () => ({ fetchReleaseNotes: jest.fn() }));

const mockFetch = fetchReleaseNotes as jest.Mock;

beforeEach(() => mockFetch.mockReset());

test('opisy z startu: wersje, nagłówki i punkty, bez sekcji Instalacja', async () => {
  const data: Record<string, string> = { 'shelfi.whatsNew.seen': JSON.stringify({ version: '1.3.3' }) };
  await runWhatsNewOnStart({
    store: { getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) },
    currentVersion: '1.4.1',
    hasCollection: () => true,
    fetchNotes: async () => [
      { version: '1.4.1', body: 'Poprawki.\r\n\r\n## Instalacja\r\nPobierz `shelfi-1.4.1.apk`.' },
      { version: '1.4.0', body: 'Dźwięki.\n\n## Nowości\n- **Odsłuch**: 30 s z Deezera.' },
    ],
    open: jest.fn(),
  });
  await render(<WhatsNewScreen />);
  expect(screen.getByText('Wersja 1.4.1')).toBeTruthy();
  expect(screen.getByText('Wersja 1.4.0')).toBeTruthy();
  expect(screen.getByText('Nowości')).toBeTruthy();
  expect(screen.getByText('Odsłuch')).toBeTruthy();
  expect(screen.getByText(': 30 s z Deezera.')).toBeTruthy();
  expect(screen.queryByText('Instalacja')).toBeNull();
  expect(screen.queryByText(/shelfi-1.4.1.apk/)).toBeNull();
  expect(mockFetch).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Super, dzięki' }));
  expect(router.back).toHaveBeenCalled();
});

test('otwarcie z Ustawień pobiera opis bieżącej wersji', async () => {
  mockFetch.mockResolvedValue([{ version: APP_VERSION, body: '- punkt' }]);
  await render(<WhatsNewScreen />);
  expect(await screen.findByText(`Wersja ${APP_VERSION}`)).toBeTruthy();
  expect(screen.getByText('punkt')).toBeTruthy();
  expect(mockFetch).toHaveBeenCalledWith({ after: null, upTo: APP_VERSION });
});

test('bez internetu – komunikat', async () => {
  mockFetch.mockResolvedValue(null);
  await render(<WhatsNewScreen />);
  expect(await screen.findByText('Nie udało się pobrać opisu. Sprawdź internet.')).toBeTruthy();
});
