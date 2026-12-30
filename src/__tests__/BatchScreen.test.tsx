import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import { router as mockRouter } from 'expo-router';
import BatchScreen from '@/app/add/batch';
import { addAllRunner } from '@/batch/addAllRunner';
import { batchStore } from '@/batch/batchStore';
import type { ReleaseCandidate } from '@/musicbrainz/types';
import { setNetwork } from '@/offline/testing/network';

jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), back: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
}));
jest.mock('@/db/DbProvider', () => ({ useDb: () => ({}) }));
const mockAddAlbum = jest.fn();
const mockSearch = jest.fn(async (_q: unknown): Promise<ReleaseCandidate[]> => []);
jest.mock('@/batch/services', () => ({
  resolveDeps: () => ({ findOnShelf: () => null, search: (q: unknown) => mockSearch(q) }),
  addFoundDeps: () => ({
    loadRelease: async (mbid: string) => ({ mbid, title: `T-${mbid}`, source: 'musicbrainz', artists: [], tracks: [] }),
    loadCover: async () => {},
    addAlbum: (a: { mbid: string }) => mockAddAlbum(a),
    deleteFile: () => {},
    queueExtras: () => {},
  }),
}));

const cand = (mbid: string, title = `T-${mbid}`): ReleaseCandidate => ({
  mbid,
  releaseGroupMbid: null,
  title,
  artistCredit: 'Artysta',
  year: 1999,
  country: 'PL',
  label: null,
  barcode: null,
  formats: ['CD'],
  trackCount: 10,
  thumbnailUrl: '',
});

const put = (code: string, state: Parameters<typeof batchStore.set>[1]) => {
  const item = batchStore.add(code)!;
  batchStore.set(item.id, state);
  return item.id;
};

/** Czeka (w act) na trwające dodawanie: `start` w trakcie zwraca obietnicę bieżącej pętli. */
const finishAdding = () =>
  act(async () => {
    if (addAllRunner.getSnapshot()) await addAllRunner.start(batchStore, undefined as never);
  });

// Dodawanie żyje poza ekranem – następny test zaczyna, gdy poprzednie się skończy.
afterEach(async () => {
  await waitFor(() => expect(addAllRunner.getSnapshot()).toBeNull());
});

beforeEach(() => {
  jest.clearAllMocks();
  batchStore.clear();
  mockAddAlbum.mockImplementation((a: { mbid: string }) => `id-${a.mbid}`);
});

test('„Dodaj wszystkie” dodaje znalezione, a kilka wydań czeka na wybór', async () => {
  put('1', { status: 'found', candidate: cand('a', 'Abbey Road') });
  put('2', { status: 'many', candidates: [cand('b'), cand('c')] });
  await render(<BatchScreen />);
  await fireEvent.press(screen.getByText('Dodaj wszystkie (1)'));
  await finishAdding();
  expect(screen.getByText('Dodano')).toBeTruthy();
  expect(mockAddAlbum).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Kilka wydań (2)')).toBeTruthy();
});

test('wybór wydania z listy zmienia pozycję na „Znaleziono”', async () => {
  put('2', { status: 'many', candidates: [cand('b', 'Wersja B'), cand('c', 'Wersja C')] });
  await render(<BatchScreen />);
  await fireEvent.press(screen.getByText('Wybierz wydanie'));
  await fireEvent.press(screen.getByText('Wersja C'));
  expect(batchStore.getSnapshot()[0]).toMatchObject({ status: 'found', candidate: { mbid: 'c' } });
  expect(screen.getByText('Dodaj wszystkie (1)')).toBeTruthy();
});

test('nie znaleziono: ręczne dodanie z kodem i pozycją listy albo pominięcie', async () => {
  const id = put('5901234123457', { status: 'none' });
  await render(<BatchScreen />);
  await fireEvent.press(screen.getByText('Dodaj ręcznie'));
  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: '/add/manual',
    params: { barcode: '5901234123457', batchItem: id },
  });
  await fireEvent.press(screen.getByText('Pomiń'));
  expect(batchStore.getSnapshot()).toHaveLength(0);
});

test('nie znaleziono: „Szukaj po tytule” otwiera wyszukiwanie z kodem i pozycją listy', async () => {
  const id = put('5901234123457', { status: 'none' });
  await render(<BatchScreen />);
  await fireEvent.press(screen.getByText('Szukaj po tytule'));
  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: '/add',
    params: { unmatched: '5901234123457', batchItem: id },
  });
});

test('błąd dodawania: komunikat i ponowna próba wraca do „Znaleziono”', async () => {
  put('1', { status: 'error', error: 'dysk pełny', candidate: cand('a') });
  await render(<BatchScreen />);
  expect(screen.getByText('dysk pełny')).toBeTruthy();
  await fireEvent.press(screen.getByText('Spróbuj ponownie'));
  expect(batchStore.getSnapshot()[0].status).toBe('found');
});

test('„Zakończ” czyści listę i wraca na półkę', async () => {
  put('1', { status: 'onShelf', albumId: 'x', title: 'Stara', artistCredit: 'A' });
  await render(<BatchScreen />);
  expect(screen.getByText('Już na półce')).toBeTruthy();
  await fireEvent.press(screen.getByText('Zakończ'));
  expect(batchStore.getSnapshot()).toHaveLength(0);
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/');
});

test('wyjście z ekranu nie przerywa dodawania', async () => {
  put('1', { status: 'found', candidate: cand('a') });
  put('2', { status: 'found', candidate: cand('b') });
  const view = await render(<BatchScreen />);
  await fireEvent.press(screen.getByText('Dodaj wszystkie (2)'));
  await view.unmount();
  await waitFor(() => expect(batchStore.getSnapshot().every((i) => i.status === 'added')).toBe(true));
  expect(mockAddAlbum).toHaveBeenCalledTimes(2);
});

test('„Ponów nieudane” ponawia wszystkie błędy naraz: wyszukiwania i dodawania', async () => {
  mockSearch.mockResolvedValueOnce([cand('x')]);
  put('1', { status: 'error', error: 'brak sieci' });
  put('2', { status: 'error', error: 'dysk pełny', candidate: cand('b') });
  put('3', { status: 'none' });
  await render(<BatchScreen />);
  await fireEvent.press(screen.getByText('Ponów nieudane (2)'));
  await waitFor(() => expect(batchStore.getSnapshot().map((i) => i.status)).toEqual(['found', 'found', 'none']));
  expect(mockSearch).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByText(/Ponów nieudane/)).toBeNull());
});

test('bez internetu lista mówi, że kody zostają do ponowienia', async () => {
  setNetwork('none');
  try {
    put('1', { status: 'error', error: 'Brak internetu' });
    await render(<BatchScreen />);
    expect(screen.getByText(/^Brak internetu: kody zostają na liście/)).toBeTruthy();
    expect(screen.getByText('Spróbuj ponownie')).toBeTruthy();
  } finally {
    setNetwork('ok');
  }
});
