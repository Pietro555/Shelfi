import { fireEvent, render, screen } from '@testing-library/react-native';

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

test('tylko winyle: pokazuje jedyny winyl i otwiera go', async () => {
  await render(<RandomScreen />);
  await fireEvent.press(screen.getByText('Tylko winyle'));
  expect(screen.getByText('Pink Floyd · 1979')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Losuj jeszcze raz'));
  expect(screen.getByText('Pink Floyd · 1979')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Otwórz płytę'));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/album/[id]', params: { id: expect.any(String) } });
});

test('„Losuj jeszcze raz” przy dwóch płytach zmienia płytę', async () => {
  await render(<RandomScreen />);
  const first = screen.queryByText('Pink Floyd · 1979') ? 'Pink Floyd · 1979' : 'The Beatles · 1969';
  await fireEvent.press(screen.getByText('Losuj jeszcze raz'));
  expect(screen.queryByText(first)).toBeNull();
});
