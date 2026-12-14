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

test('panel filtrów startuje zwinięty; gatunek z kolekcji zawęża półkę', async () => {
  await render(<ShelfScreen />);
  expect(screen.queryByText('progressive rock')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Filtry i sortowanie' }));
  await fireEvent.press(screen.getByText('progressive rock'));
  expect(screen.getAllByText('The Wall').length).toBeGreaterThan(0);
  expect(screen.queryAllByText('Abbey Road')).toHaveLength(0);
  await fireEvent.press(screen.getByRole('button', { name: 'Filtry i sortowanie (1)' }));
  expect(screen.getByText('progressive rock')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Filtry i sortowanie (1)' }));
  await fireEvent.press(screen.getByText('Wyczyść filtry'));
  expect(screen.getAllByText('Abbey Road').length).toBeGreaterThan(0);
});

test('dekada „lata 60.” zostawia Abbey Road', async () => {
  await render(<ShelfScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Filtry i sortowanie' }));
  await fireEvent.press(screen.getByText('lata 60.'));
  expect(screen.getAllByText('Abbey Road').length).toBeGreaterThan(0);
  expect(screen.queryAllByText('The Wall')).toHaveLength(0);
  await fireEvent.press(screen.getByText('Wyczyść filtry'));
});

test('szukanie po utworze pokazuje płytę i dopasowany utwór', async () => {
  await render(<ShelfScreen />);
  await fireEvent.changeText(screen.getByLabelText('Szukaj na półce'), 'comfortably');
  expect(screen.getAllByText('The Wall').length).toBeGreaterThan(0);
  expect(screen.getByText('♪ Comfortably Numb')).toBeOnTheScreen();
  expect(screen.queryAllByText('Abbey Road')).toHaveLength(0);
  await fireEvent.changeText(screen.getByLabelText('Szukaj na półce'), '');
});

test('literówka w wyszukiwaniu pokazuje podobne płyty z dopiskiem', async () => {
  await render(<ShelfScreen />);
  await fireEvent.changeText(screen.getByLabelText('Szukaj na półce'), 'abey raod');
  expect(screen.getAllByText('Abbey Road').length).toBeGreaterThan(0);
  expect(screen.getByText('Brak dokładnych wyników – pokazuję podobne')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Szukaj na półce'), 'abbey');
  expect(screen.queryByText('Brak dokładnych wyników – pokazuję podobne')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Szukaj na półce'), '');
});

test('przy kilku płytach indeksu A–Z nie ma', async () => {
  await render(<ShelfScreen />);
  expect(screen.queryByTestId('alpha-index')).toBeNull();
});

describe('widok półki z grzbietami (Ustawienia → Widok półki)', () => {
  const { Storage } = jest.requireMock('expo-sqlite/kv-store');
  beforeEach(() => Storage.setItemSync('shelfi.shelfStyle', 'spines'));
  afterEach(() => Storage.setItemSync('shelfi.shelfStyle', 'basic'));

  test('płyty stoją grzbietami: „Półka” zamiast „Siatka”, skrót formatu, bez przełącznika gęstości', async () => {
    await render(<ShelfScreen />);
    expect(screen.getByText('Półka')).toBeOnTheScreen();
    expect(screen.queryByText('Siatka')).toBeNull();
    expect(screen.getAllByText('LP').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText('Widok kompaktowy')).toBeNull();
    expect(screen.queryByLabelText('Widok normalny')).toBeNull();
  });

  test('dotknięcie grzbietu otwiera płytę', async () => {
    const { router } = jest.requireMock('expo-router');
    await render(<ShelfScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Pink Floyd – The Wall' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/album/[id]', params: { id: expect.any(String) } });
  });

  test('szukajka zawęża grzbiety', async () => {
    await render(<ShelfScreen />);
    await fireEvent.changeText(screen.getByLabelText('Szukaj na półce'), 'abbey');
    expect(screen.getByRole('button', { name: 'The Beatles – Abbey Road' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Pink Floyd – The Wall' })).toBeNull();
  });

  test('widok „Artyści” zostaje listą', async () => {
    await render(<ShelfScreen />);
    await fireEvent.press(screen.getByText('Artyści'));
    expect(screen.queryAllByText('LP')).toHaveLength(0);
  });
});
