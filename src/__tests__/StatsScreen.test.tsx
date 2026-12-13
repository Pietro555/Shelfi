import { render, screen } from '@testing-library/react-native';

// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import StatsScreen from '@/app/stats';

jest.mock('expo-router', () => ({
  useFocusEffect: (cb: () => void) => jest.requireActual('react').useEffect(cb, []),
}));

jest.mock('@/db/DbProvider', () => {
  const { createTestDb } = jest.requireActual('@/db/testing/testDb');
  const { seedSampleData } = jest.requireActual('@/shelf/sampleData');
  const db = createTestDb();
  seedSampleData(db);
  return { useDb: () => db };
});

test('pokazuje liczbę płyt, podział na formaty, artystów i dekady', async () => {
  await render(<StatsScreen />);
  expect(screen.getByText('Płyty')).toBeOnTheScreen();
  expect(screen.getByText('Najczęstsi artyści')).toBeOnTheScreen();
  expect(screen.getByText('Dekady')).toBeOnTheScreen();
  expect(screen.getByText('lata 70.')).toBeOnTheScreen();
  expect(screen.getByText('Pink Floyd')).toBeOnTheScreen();
});
