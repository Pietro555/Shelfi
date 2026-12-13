import { fireEvent, render, screen } from '@testing-library/react-native';

// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import ShelfScreen from '@/app/index';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  Link: () => null,
  Stack: { Screen: () => null },
  useFocusEffect: (cb: () => void) => jest.requireActual('react').useEffect(cb, []),
}));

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
