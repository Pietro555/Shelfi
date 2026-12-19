import { act, fireEvent, render, screen } from '@testing-library/react-native';

// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import { router } from 'expo-router';
import ReleasePreviewScreen from '@/app/add/release/[mbid]';
import { useDb } from '@/db/DbProvider';
import * as repository from '@/shelf/repository';
import { deleteAlbum, getAlbum, listShelf } from '@/shelf/repository';
import type { NewAlbum } from '@/shelf/types';

jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => {},
}));

// Odsłuch z Deezera ma własne testy (useTrackPreviews); tu bez sieci i bez odtwarzacza.
jest.mock('@/preview/services', () => ({
  previewDeps: {
    find: async () => null,
    player: { play() {}, pause() {}, resume() {}, stop() {}, seekTo() {}, subscribe: () => () => {} },
  },
}));

let mockParams: { mbid: string; barcode?: string; artist?: string } = { mbid: 'rel' };

jest.mock('@/db/DbProvider', () => {
  const { createTestDb } = jest.requireActual('@/db/testing/testDb');
  const db = createTestDb();
  return { useDb: () => db };
});

jest.mock('@/covers/coverFiles', () => ({ deleteCoverFile: jest.fn() }));

let mockCover: (path: string | null) => void = () => {};
jest.mock('@/add/services', () => ({
  loadRelease: async (): Promise<NewAlbum> => ({
    mbid: 'rel',
    releaseGroupMbid: 'rg-bridge',
    source: 'MUSICBRAINZ',
    title: 'Bridge Over Troubled Water',
    artists: [{ artist: { mbid: null, name: 'Simon & Garfunkel' } }],
    tracks: [{ position: 1, title: 'Bridge' }],
  }),
  extrasDeps: () => ({
    knownArtist: () => null,
    fetchBio: async () => null,
    downloadArtistImage: async () => null,
    downloadCover: () =>
      new Promise<string | null>((r) => {
        mockCover = r;
      }),
    findDiscImage: async () => null,
    downloadDiscImage: async () => null,
  }),
}));

// Wspólna baza atrapy useDb – każdy test zaczyna z pustą półką.
beforeEach(() => {
  mockParams = { mbid: 'rel' };
  const db = useDb();
  for (const a of listShelf(db)) deleteAlbum(db, a.id);
});

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)));

test('podgląd widać, zanim dotrze okładka; potem linia doładowania znika', async () => {
  await render(<ReleasePreviewScreen />);
  await flush();
  expect(screen.getAllByText('Bridge Over Troubled Water').length).toBeGreaterThan(0);
  expect(screen.getByText('Pobieram okładkę i opis artysty…')).toBeTruthy();
  mockCover(null);
  await flush();
  expect(screen.queryByText('Pobieram okładkę i opis artysty…')).toBeNull();
});

test('„Dodaj” w trakcie doładowania czeka i dodaje płytę z okładką', async () => {
  await render(<ReleasePreviewScreen />);
  await flush();
  await fireEvent.press(screen.getByText('Dodaj na półkę'));
  expect(screen.getByText('Kończę pobieranie…')).toBeTruthy();
  expect(router.dismissTo).not.toHaveBeenCalled();

  mockCover('/f/cover.jpg');
  await flush();
  expect(router.dismissTo).toHaveBeenCalledWith('/');
  const db = useDb();
  const added = listShelf(db).find((a) => a.title === 'Bridge Over Troubled Water');
  expect(added).toBeTruthy();
  expect(getAlbum(db, added!.id)?.coverPath).toBe('/f/cover.jpg');
});

test('dwa szybkie stuknięcia w „Dodaj” dodają płytę raz, bez komunikatu o duplikacie', async () => {
  (router.dismissTo as jest.Mock).mockClear();
  await render(<ReleasePreviewScreen />);
  await flush();
  mockCover(null);
  await flush();
  const button = screen.getByText('Dodaj na półkę');
  await act(async () => {
    fireEvent.press(button);
    fireEvent.press(button);
  });
  await flush();
  expect(router.dismissTo).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Ta płyta jest już na półce.')).toBeNull();
});

test('zeskanowany kod spoza MusicBrainz trafia do płyty bez własnego kodu', async () => {
  mockParams = { mbid: 'rel', barcode: '5021732758316' };
  await render(<ReleasePreviewScreen />);
  await flush();
  mockCover(null);
  await flush();
  await fireEvent.press(screen.getByText('Dodaj na półkę'));
  await flush();
  const db = useDb();
  const added = listShelf(db).find((a) => a.title === 'Bridge Over Troubled Water');
  expect(getAlbum(db, added!.id)?.barcode).toBe('5021732758316');
});

test('inny błąd zapisu pokazuje komunikat i pozwala spróbować ponownie', async () => {
  const spy = jest.spyOn(repository, 'addAlbum').mockImplementationOnce(() => {
    throw new Error('disk full');
  });
  await render(<ReleasePreviewScreen />);
  await flush();
  mockCover(null);
  await flush();
  await fireEvent.press(screen.getByText('Dodaj na półkę'));
  await flush();
  expect(screen.getByText('Nie udało się dodać płyty: disk full')).toBeOnTheScreen();
  expect(screen.getByText('Dodaj na półkę')).toBeOnTheScreen();
  spy.mockRestore();
});

test('inne wydanie tego albumu na półce: ostrzeżenie, ale można dodać', async () => {
  const db = useDb();
  repository.addAlbum(db, {
    mbid: 'rel-lp',
    releaseGroupMbid: 'rg-bridge',
    source: 'MUSICBRAINZ',
    title: 'Bridge Over Troubled Water',
    format: 'VINYL',
    year: 1970,
    artists: [{ artist: { name: 'Simon & Garfunkel' } }],
    tracks: [],
  });
  await render(<ReleasePreviewScreen />);
  await flush();
  mockCover(null);
  await flush();
  expect(screen.getByText('Masz już ten album na półce: Winyl (1970)')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Dodaj na półkę'));
  await flush();
  expect(listShelf(db).filter((a) => a.title === 'Bridge Over Troubled Water')).toHaveLength(2);
});

test('to samo wydanie na półce: komunikat od razu, bez przycisku dodawania', async () => {
  const db = useDb();
  repository.addAlbum(db, {
    mbid: 'rel',
    releaseGroupMbid: 'rg-bridge',
    source: 'MUSICBRAINZ',
    title: 'Bridge Over Troubled Water',
    artists: [{ artist: { name: 'Simon & Garfunkel' } }],
    tracks: [],
  });
  await render(<ReleasePreviewScreen />);
  await flush();
  mockCover(null);
  await flush();
  expect(screen.getByText('Ta płyta jest już na półce.')).toBeOnTheScreen();
  expect(screen.queryByText('Dodaj na półkę')).toBeNull();
});

test('otwarte z ekranu artysty: po dodaniu powrót do artysty', async () => {
  (router.dismissTo as jest.Mock).mockClear();
  mockParams = { mbid: 'rel', artist: 'Simon & Garfunkel' };
  await render(<ReleasePreviewScreen />);
  await flush();
  mockCover(null);
  await flush();
  await fireEvent.press(screen.getByText('Dodaj na półkę'));
  await flush();
  expect(router.dismissTo).toHaveBeenCalledWith({
    pathname: '/artist/[name]',
    params: { name: 'Simon & Garfunkel' },
  });
});
