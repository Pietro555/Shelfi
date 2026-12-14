import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { router } from 'expo-router';
import ChooseEditionScreen from '@/app/add/edition/[group]';
import type { ReleaseCandidate } from '@/musicbrainz/types';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ group: 'rg-met', title: 'Meteora', artist: 'Linkin Park' }),
}));

const mockBrowse = jest.fn<Promise<ReleaseCandidate[]>, [string]>();
jest.mock('@/add/services', () => ({
  musicBrainz: { browseGroupReleases: (id: string) => mockBrowse(id) },
}));

const candidate = (mbid: string, formats: string[]): ReleaseCandidate => ({
  mbid,
  releaseGroupMbid: 'rg-met',
  title: 'Meteora',
  artistCredit: 'Linkin Park',
  year: 2003,
  country: 'US',
  label: null,
  barcode: null,
  formats,
  trackCount: 13,
  thumbnailUrl: `https://coverartarchive.org/release/${mbid}/front-250`,
});

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)));

beforeEach(() => {
  jest.clearAllMocks();
});

test('kilka wydań: lista do wyboru, podgląd wraca do artysty', async () => {
  mockBrowse.mockResolvedValue([candidate('cd', ['CD']), candidate('lp', ['12" Vinyl'])]);
  await render(<ChooseEditionScreen />);
  await flush();
  expect(mockBrowse).toHaveBeenCalledWith('rg-met');
  expect(screen.getByText('Wybierz wydanie, które masz (2).')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('2003 · USA · 12" Vinyl'));
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/add/release/[mbid]',
    params: { mbid: 'lp', artist: 'Linkin Park' },
  });
});

test('jedno wydanie: od razu podgląd', async () => {
  mockBrowse.mockResolvedValue([candidate('cd', ['CD'])]);
  await render(<ChooseEditionScreen />);
  await flush();
  expect(router.replace).toHaveBeenCalledWith({
    pathname: '/add/release/[mbid]',
    params: { mbid: 'cd', artist: 'Linkin Park' },
  });
});

test('błąd sieci: komunikat i ponowienie', async () => {
  const { NetworkError } = jest.requireActual('@/musicbrainz/client');
  mockBrowse.mockRejectedValueOnce(new NetworkError('Brak połączenia z internetem'));
  mockBrowse.mockResolvedValueOnce([candidate('cd', ['CD']), candidate('lp', ['12" Vinyl'])]);
  await render(<ChooseEditionScreen />);
  await flush();
  expect(screen.getByText(/Nie udało się połączyć z MusicBrainz/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Spróbuj ponownie'));
  await flush();
  expect(mockBrowse).toHaveBeenCalledTimes(2);
  expect(screen.getByText('Wybierz wydanie, które masz (2).')).toBeOnTheScreen();
});
