import { fireEvent, render, screen } from '@testing-library/react-native';

import type { ReleaseCandidate } from '@/musicbrainz/types';
// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import { router } from 'expo-router';
import AddScreen from '@/app/add';

jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({}),
}));

let mockTotal: number | undefined;
const mockSearch = jest.fn<Promise<ReleaseCandidate[]>, [{ text?: string; barcode?: string; fuzzy?: boolean }]>();
jest.mock('@/add/services', () => ({
  musicBrainz: {
    searchReleasesPage: async (q: { text?: string; barcode?: string; fuzzy?: boolean }) => {
      const results = await mockSearch(q);
      return { results, total: mockTotal ?? results.length };
    },
  },
}));

jest.mock('@/db/DbProvider', () => {
  const { createTestDb } = jest.requireActual('@/db/testing/testDb');
  const db = createTestDb();
  return { useDb: () => db };
});

function c(mbid: string, title: string, artistCredit: string, formats: string[]): ReleaseCandidate {
  return {
    mbid,
    releaseGroupMbid: null,
    title,
    artistCredit,
    year: null,
    country: null,
    label: null,
    barcode: null,
    formats,
    trackCount: 1,
    thumbnailUrl: '',
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  mockTotal = undefined;
  mockSearch.mockReset();
  (router.push as jest.Mock).mockClear();
});

async function searchText(text: string) {
  await fireEvent.changeText(screen.getByLabelText('Tytuł lub artysta'), text);
  await fireEvent.press(screen.getByText('Szukaj'));
  await flush();
}

test('wyniki tekstowe są ułożone od najbardziej podobnych', async () => {
  mockSearch.mockResolvedValue([
    c('a', 'A Play', 'Aaron', ['CD']),
    c('b', 'Play', 'Brandy', ['CD']),
    c('e', 'Play', 'Ed Sheeran', ['CD']),
  ]);
  await render(<AddScreen />);
  await searchText('ed sheeran play');
  const titles = screen.getAllByText(/^(A Play|Play)$/).map((n) => n.props.children);
  expect(titles).toEqual(['Play', 'Play', 'A Play']);
  expect(screen.getAllByText(/Ed Sheeran|Brandy|Aaron/).map((n) => n.props.children)).toEqual([
    'Ed Sheeran',
    'Brandy',
    'Aaron',
  ]);
});

test('filtr CD / Winyle / Wszystkie z liczbą wyników', async () => {
  mockSearch.mockResolvedValue([
    c('cd', 'Play', 'Ed Sheeran', ['CD']),
    c('lp', 'Play', 'Ed Sheeran', ['12" Vinyl']),
    c('dig', 'Play', 'Ed Sheeran', ['Digital Media']),
  ]);
  await render(<AddScreen />);
  await searchText('play');
  expect(screen.getAllByText('Ed Sheeran')).toHaveLength(3);
  await fireEvent.press(screen.getByText('Winyle (1)'));
  expect(screen.getAllByText('Ed Sheeran')).toHaveLength(1);
  expect(screen.getByText(/12" Vinyl/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('CD (1)'));
  expect(screen.getByText(/^CD$/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Wszystkie (3)'));
  expect(screen.getAllByText('Ed Sheeran')).toHaveLength(3);
});

test('filtr bez pasujących wydań mówi o tym zamiast „Nic nie znaleziono”', async () => {
  mockSearch.mockResolvedValue([c('cd', 'Play', 'Ed Sheeran', ['CD'])]);
  await render(<AddScreen />);
  await searchText('play');
  await fireEvent.press(screen.getByText('Winyle (0)'));
  expect(screen.getByText('Brak winyli wśród wyników')).toBeOnTheScreen();
});

test('kod spoza MusicBrainz: podpowiedź i przekazanie kodu do wydania wybranego z wyszukiwania po tytule', async () => {
  mockSearch.mockResolvedValueOnce([]).mockResolvedValueOnce([c('lp', 'Play', 'Ed Sheeran', ['12" Vinyl'])]);
  await render(<AddScreen />);
  await fireEvent.changeText(screen.getByLabelText('Kod kreskowy'), '5021732758316');
  await fireEvent.press(screen.getByText('Szukaj'));
  await flush();
  expect(screen.getByText(/Tego kodu nie ma w MusicBrainz/)).toBeOnTheScreen();

  await searchText('ed sheeran play');
  expect(mockSearch).toHaveBeenLastCalledWith({ text: 'ed sheeran play' });
  await fireEvent.press(screen.getByText('Play'));
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/add/release/[mbid]',
    params: { mbid: 'lp', barcode: '5021732758316' },
  });
});

test('zwykłe wyszukiwanie po tytule nie dopisuje żadnego kodu', async () => {
  mockSearch.mockResolvedValue([c('lp', 'Play', 'Ed Sheeran', ['12" Vinyl'])]);
  await render(<AddScreen />);
  await searchText('play');
  await fireEvent.press(screen.getByText('Play'));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/add/release/[mbid]', params: { mbid: 'lp' } });
});

test('lista ucięta limitem: informacja, ile wydań pokazano', async () => {
  mockTotal = 1234;
  mockSearch.mockResolvedValue([c('e', 'Play', 'Ed Sheeran', ['CD'])]);
  await render(<AddScreen />);
  await searchText('play');
  expect(
    screen.getByText('Pokazano 1 najtrafniejszych z 1234 wydań.\nBrak Twojej płyty?\nDopisz artystę lub więcej słów.'),
  ).toBeOnTheScreen();
});

test('pełna lista: bez informacji o limicie', async () => {
  mockSearch.mockResolvedValue([c('e', 'Play', 'Ed Sheeran', ['CD'])]);
  await render(<AddScreen />);
  await searchText('play');
  expect(screen.queryByText(/^Pokazano/)).toBeNull();
});

describe('literówki', () => {
  const puppets = c('p', 'Master of Puppets', 'Metallica', ['CD']);

  test('bez pełnego trafienia drugie zapytanie z tolerancją i dopisek o podobnej pisowni', async () => {
    mockSearch.mockImplementation(async (q) => (q.fuzzy ? [puppets] : []));
    await render(<AddScreen />);
    await searchText('metalica pupets');
    await flush();
    expect(mockSearch.mock.calls.map(([q]) => q)).toEqual([
      { text: 'metalica pupets' },
      { text: 'metalica pupets', fuzzy: true },
    ]);
    expect(screen.getByText('Master of Puppets')).toBeTruthy();
    expect(screen.getByText(/pokazuję wyniki o podobnej pisowni/)).toBeTruthy();
  });

  test('błąd drugiego zapytania: zostają wyniki pierwszego, bez komunikatu błędu', async () => {
    const other = c('o', 'Master of Reality', 'Black Sabbath', ['CD']);
    mockSearch.mockImplementation(async (q) => {
      if (q.fuzzy) throw new Error('HTTP 503');
      return [other];
    });
    await render(<AddScreen />);
    await searchText('metalica master');
    await flush();
    expect(screen.getByText('Master of Reality')).toBeTruthy();
    expect(screen.queryByText(/podobnej pisowni/)).toBeNull();
    expect(screen.queryByText(/nie powiodło się/)).toBeNull();
  });

  test('pełne trafienie: jedno zapytanie', async () => {
    mockSearch.mockResolvedValue([puppets]);
    await render(<AddScreen />);
    await searchText('metallica puppets');
    expect(mockSearch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/podobnej pisowni/)).toBeNull();
  });
});
