import { act, fireEvent, render, screen } from '@testing-library/react-native';

// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import { router } from 'expo-router';
import RandomScreen from '@/app/random';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  Stack: { Screen: () => null },
  useFocusEffect: (cb: () => void) => jest.requireActual('react').useEffect(cb, []),
}));

jest.mock('@/db/DbProvider', () => {
  const { createTestDb } = jest.requireActual('@/db/testing/testDb');
  const { addAlbum } = jest.requireActual('@/shelf/repository');
  const db = createTestDb();
  addAlbum(db, { source: 'MANUAL', title: 'The Wall', year: 1979, format: 'VINYL', artists: [{ artist: { name: 'Pink Floyd' } }], tracks: [] });
  addAlbum(db, { source: 'MANUAL', title: 'Abbey Road', year: 1969, format: 'CD', artists: [{ artist: { name: 'The Beatles' } }], tracks: [] });
  return { useDb: () => db };
});

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** Naciska „Losuj” i przewija całą animację. */
async function spin(label = 'Losuj') {
  await fireEvent.press(screen.getByText(label));
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
}

test('na starcie nic nie jest wylosowane – czeka na „Losuj”', async () => {
  await render(<RandomScreen />);
  expect(screen.getByText('Naciśnij „Losuj”, a Shelfi wybierze płytę')).toBeOnTheScreen();
  expect(screen.queryByText('Pink Floyd · 1979')).toBeNull();
  expect(screen.queryByText('The Beatles · 1969')).toBeNull();
  expect(screen.queryByText('Otwórz płytę')).toBeNull();
});

test('podczas animacji nie ma wyniku ani przycisku „Otwórz płytę”, po niej jest', async () => {
  await render(<RandomScreen />);
  await fireEvent.press(screen.getByText('Losuj'));
  expect(screen.getByText('Losuję…')).toBeOnTheScreen();
  expect(screen.queryByText('Otwórz płytę')).toBeNull();
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  expect(screen.getByText('Otwórz płytę')).toBeOnTheScreen();
});

test('tylko winyle: losuje jedyny winyl i otwiera go', async () => {
  await render(<RandomScreen />);
  await fireEvent.press(screen.getByText('Tylko winyle'));
  await spin();
  expect(screen.getByText('Pink Floyd · 1979')).toBeOnTheScreen();
  await spin('Losuj jeszcze raz');
  expect(screen.getByText('Pink Floyd · 1979')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Otwórz płytę'));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/album/[id]', params: { id: expect.any(String) } });
});

test('„Losuj jeszcze raz” przy dwóch płytach zmienia płytę', async () => {
  await render(<RandomScreen />);
  await spin();
  const first = screen.queryByText('Pink Floyd · 1979') ? 'Pink Floyd · 1979' : 'The Beatles · 1969';
  await spin('Losuj jeszcze raz');
  expect(screen.queryByText(first)).toBeNull();
});

test('zmiana formatu czyści wynik', async () => {
  await render(<RandomScreen />);
  await spin();
  await fireEvent.press(screen.getByText('Tylko CD'));
  expect(screen.queryByText('Otwórz płytę')).toBeNull();
  expect(screen.getByText('Naciśnij „Losuj”, a Shelfi wybierze płytę')).toBeOnTheScreen();
});

test('wybór „Tylko inne” tylko, gdy na półce są płyty w formacie Inne', async () => {
  const view = await render(<RandomScreen />);
  expect(screen.queryByText('Tylko inne')).toBeNull();
  await view.unmount();
  const { useDb } = jest.requireMock('@/db/DbProvider');
  const { addAlbum } = jest.requireActual('@/shelf/repository');
  addAlbum(useDb(), { source: 'MANUAL', title: 'Mixtape', format: 'OTHER', artists: [{ artist: { name: 'X' } }], tracks: [] });
  await render(<RandomScreen />);
  expect(screen.getByText('Wszystkie')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Tylko inne'));
  await spin();
  expect(screen.getByText('X')).toBeOnTheScreen();
});
