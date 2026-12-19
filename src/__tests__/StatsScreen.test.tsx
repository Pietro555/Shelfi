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
  // liczone po pierwszym rysunku
  expect(await screen.findByText('Płyty')).toBeOnTheScreen();
  expect(screen.getByText('Najczęstsi artyści')).toBeOnTheScreen();
  expect(screen.getByText('Dekady')).toBeOnTheScreen();
  expect(screen.getByText('lata 70.')).toBeOnTheScreen();
  expect(screen.getByText('Pink Floyd')).toBeOnTheScreen();
});

test('pokazuje gatunki, wytwórnie i przyrost kolekcji z bieżącym miesiącem', async () => {
  await render(<StatsScreen />);
  expect(await screen.findByText('Gatunki')).toBeOnTheScreen();
  expect(screen.getByText('progressive rock')).toBeOnTheScreen();
  expect(screen.getByText('Wytwórnie')).toBeOnTheScreen();
  expect(screen.getByText('Harvest')).toBeOnTheScreen();
  expect(screen.getByText('Przyrost kolekcji')).toBeOnTheScreen();
  expect(screen.getByText('W tym miesiącu')).toBeOnTheScreen();
  expect(screen.getByText('W ostatnich 12 mies.')).toBeOnTheScreen();
  const month = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'][new Date().getMonth()];
  expect(screen.getAllByText(month).length).toBeGreaterThan(0);
});
