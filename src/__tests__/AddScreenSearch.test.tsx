import { fireEvent, render, screen } from '@testing-library/react-native';

import type { ReleaseCandidate } from '@/musicbrainz/types';
// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import { router } from 'expo-router';
import AddScreen from '@/app/add';
import { OfflineError, resetOfflineModeCache, setOfflineMode } from '@/offline/offlineMode';
import { setNetwork } from '@/offline/testing/network';

jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({}),
}));

let mockTotal: number | undefined;
const mockSearch = jest.fn<
  Promise<ReleaseCandidate[]>,
  [{ text?: string; barcode?: string; fuzzy?: boolean; formats?: string[] }]
>();
jest.mock('@/add/services', () => ({
  musicBrainz: {
    searchReleasesPage: async (q: { text?: string; barcode?: string; fuzzy?: boolean; formats?: string[] }) => {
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

test('wybór nośnika przed szukaniem: opcje i zapytanie tylko o ten nośnik', async () => {
  mockSearch.mockResolvedValue([
    c('lp', 'Play', 'Ed Sheeran', ['12" Vinyl']),
    // MusicBrainz zwraca wydanie z CD i winylem także przy „Tylko CD”, ale na półce byłby to winyl.
    c('box', 'Play', 'Ed Sheeran', ['CD', '12" Vinyl']),
  ]);
  await render(<AddScreen />);
  for (const label of ['Wszystko', 'CD i winyle', 'Tylko CD', 'Inne']) {
    expect(screen.getByText(label)).toBeOnTheScreen();
  }
  await fireEvent.press(screen.getByText('Tylko winyle'));
  expect(mockSearch).not.toHaveBeenCalled();
  await searchText('play');
  expect(mockSearch).toHaveBeenLastCalledWith({ text: 'play', formats: ['VINYL'] });
  expect(screen.getAllByText('Ed Sheeran')).toHaveLength(2);

  await fireEvent.press(screen.getByText('Tylko CD'));
  await flush();
  expect(mockSearch).toHaveBeenLastCalledWith({ text: 'play', formats: ['CD'] });
  expect(screen.getByText('Nie znaleziono płyt CD')).toBeOnTheScreen();

  await fireEvent.press(screen.getByText('Wszystko'));
  await flush();
  expect(mockSearch).toHaveBeenLastCalledWith({ text: 'play' });
  expect(screen.getAllByText('Ed Sheeran')).toHaveLength(2);
});

test('CD i winyle oraz Inne: odpowiednie nośniki w zapytaniu', async () => {
  mockSearch.mockResolvedValue([c('dig', 'Play', 'Ed Sheeran', ['Digital Media'])]);
  await render(<AddScreen />);
  await fireEvent.press(screen.getByText('CD i winyle'));
  await searchText('play');
  expect(mockSearch).toHaveBeenLastCalledWith({ text: 'play', formats: ['CD', 'VINYL'] });
  expect(screen.getByText('Nie znaleziono płyt CD ani winyli')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Inne'));
  await flush();
  expect(mockSearch).toHaveBeenLastCalledWith({ text: 'play', formats: ['OTHER'] });
  expect(screen.getByText('Ed Sheeran')).toBeOnTheScreen();
});

test('kod kreskowy szuka bez filtra nośnika', async () => {
  mockSearch.mockResolvedValue([]);
  await render(<AddScreen />);
  await fireEvent.press(screen.getByText('Tylko winyle'));
  await fireEvent.changeText(screen.getByLabelText('Kod kreskowy'), '724384260927');
  await fireEvent.press(screen.getByText('Szukaj'));
  await flush();
  expect(mockSearch).toHaveBeenLastCalledWith({ barcode: '724384260927' });
  await fireEvent.press(screen.getByText('Tylko CD'));
  await flush();
  expect(mockSearch).toHaveBeenCalledTimes(1);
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

  test('drugie zapytanie zachowuje wybrany nośnik', async () => {
    mockSearch.mockImplementation(async (q) => (q.fuzzy ? [{ ...puppets, formats: ['Vinyl'] }] : []));
    await render(<AddScreen />);
    await fireEvent.press(screen.getByText('Tylko winyle'));
    await searchText('metalica pupets');
    await flush();
    expect(mockSearch.mock.calls.map(([q]) => q)).toEqual([
      { text: 'metalica pupets', formats: ['VINYL'] },
      { text: 'metalica pupets', fuzzy: true, formats: ['VINYL'] },
    ]);
    expect(screen.getByText('Master of Puppets')).toBeTruthy();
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

describe('tryb offline', () => {
  afterEach(() => {
    setOfflineMode(false, null);
    resetOfflineModeCache();
  });

  test('pokazuje informację z przyciskiem wyłączenia, a wyszukiwanie mówi o trybie offline', async () => {
    setOfflineMode(true, null);
    mockSearch.mockRejectedValue(new OfflineError());
    await render(<AddScreen />);
    expect(screen.getByText(/wyszukiwanie w MusicBrainz nie działa/)).toBeTruthy();
    await searchText('play');
    expect(screen.getByText(/Tryb offline jest włączony.*Możesz dodać płytę ręcznie/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Wyłącz tryb offline'));
    expect(screen.queryByText(/wyszukiwanie w MusicBrainz nie działa/)).toBeNull();
  });

  test('bez trybu offline nie ma informacji', async () => {
    await render(<AddScreen />);
    expect(screen.queryByText(/wyszukiwanie w MusicBrainz nie działa/)).toBeNull();
  });
});

describe('brak internetu', () => {
  afterEach(() => {
    setNetwork('ok');
    setOfflineMode(false, null);
    resetOfflineModeCache();
  });

  test('ostrzega przed szukaniem, a „Szukaj” od razu mówi o braku internetu bez zapytania', async () => {
    setNetwork('none');
    await render(<AddScreen />);
    expect(screen.getByText(/^Brak internetu: wyszukiwanie/)).toBeTruthy();
    await searchText('play');
    expect(screen.getByText(/^Nie wyszukano, bo telefon nie ma internetu/)).toBeTruthy();
    expect(mockSearch).not.toHaveBeenCalled();
  });

  test('po powrocie internetu ponowne „Szukaj” wyszukuje', async () => {
    mockSearch.mockResolvedValue([c('a', 'Play', 'Ed Sheeran', ['CD'])]);
    setNetwork('none');
    await render(<AddScreen />);
    await searchText('play');
    setNetwork('ok');
    await fireEvent.press(screen.getByText('Szukaj'));
    await flush();
    expect(screen.getByText('Ed Sheeran')).toBeTruthy();
    expect(screen.queryByText(/^Brak internetu/)).toBeNull();
  });

  test('sieć bez dostępu do internetu: ostrzeżenie, ale wyszukiwanie rusza', async () => {
    mockSearch.mockResolvedValue([]);
    setNetwork('weak');
    await render(<AddScreen />);
    expect(screen.getByText(/internet może być niedostępny/)).toBeTruthy();
    await searchText('play');
    expect(mockSearch).toHaveBeenCalled();
  });

  test('w trybie offline jest tylko komunikat o trybie offline', async () => {
    setNetwork('none');
    setOfflineMode(true, null);
    await render(<AddScreen />);
    expect(screen.getByText(/^Tryb offline: wyszukiwanie/)).toBeTruthy();
    expect(screen.queryByText(/^Brak internetu/)).toBeNull();
  });
});
