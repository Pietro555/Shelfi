import { act, fireEvent, render, screen } from '@testing-library/react-native';

// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import ShelfScreen from '@/app/index';
import { setUpdate } from '@/update/updateState';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  Link: () => null,
  // Nagłówek renderowany w teście, żeby dało się nacisnąć jego ikony.
  Stack: { Screen: ({ options }: { options?: { headerRight?: () => unknown } }) => options?.headerRight?.() ?? null },
  useFocusEffect: (cb: () => void) => jest.requireActual('react').useEffect(cb, []),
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

jest.mock('@/db/DbProvider', () => {
  const { createTestDb } = jest.requireActual('@/db/testing/testDb');
  const { seedSampleData } = jest.requireActual('@/shelf/sampleData');
  const db = createTestDb();
  seedSampleData(db);
  return { useDb: () => db };
});

test('przełączenie widoku nie przebudowuje pola wyszukiwania (klawiatura zostaje)', async () => {
  await render(<ShelfScreen />);
  const input = screen.getByLabelText('Szukaj na półce');
  await fireEvent.press(screen.getByText('Artyści'));
  expect(screen.getByLabelText('Szukaj na półce')).toBe(input);
});

test('na półce nie ma przycisku „Dodaj przykładowe płyty” (także w Expo Go)', async () => {
  await render(<ShelfScreen />);
  expect(screen.queryByText('Dodaj przykładowe płyty')).toBeNull();
});

test('ikona widoku kompaktowego przełącza siatkę na listę z „Artysta · rok · format” i z powrotem', async () => {
  await render(<ShelfScreen />);
  expect(screen.queryByText('Pink Floyd · 1979 · Winyl')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Widok kompaktowy'));
  expect(screen.getByText('Pink Floyd · 1979 · Winyl')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Widok normalny'));
  expect(screen.queryByText('Pink Floyd · 1979 · Winyl')).toBeNull();
});

test('widok kompaktowy nie zmienia widoku „Artyści”, a przełącznik jest tam ukryty', async () => {
  await render(<ShelfScreen />);
  await fireEvent.press(screen.getByLabelText('Widok kompaktowy'));
  await fireEvent.press(screen.getByText('Artyści'));
  expect(screen.queryByText('Pink Floyd · 1979 · Winyl')).toBeNull();
  expect(screen.queryByLabelText('Widok normalny')).toBeNull();
  await fireEvent.press(screen.getByText('Siatka'));
  await fireEvent.press(screen.getByLabelText('Widok normalny'));
});

test('kropka na Ustawieniach, gdy jest nowa wersja', async () => {
  await render(<ShelfScreen />);
  expect(screen.getByRole('button', { name: 'Ustawienia' })).toBeTruthy();
  expect(screen.queryByTestId('header-icon-badge')).toBeNull();
  await act(async () => setUpdate({ version: '99.0.0', url: 'https://example.test/a.apk' }));
  expect(screen.getByRole('button', { name: 'Ustawienia, dostępna aktualizacja' })).toBeTruthy();
  expect(screen.getByTestId('header-icon-badge')).toBeTruthy();
  await act(async () => setUpdate(null));
});
