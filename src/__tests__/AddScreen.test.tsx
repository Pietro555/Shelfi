import { render } from '@testing-library/react-native';

import type { ReleaseCandidate } from '@/musicbrainz/types';
// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import { router } from 'expo-router';
import AddScreen from '@/app/add';

jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ barcode: '5099750442227', scanId: '1' }),
}));

let mockResolve: (r: ReleaseCandidate[]) => void = () => {};
jest.mock('@/add/services', () => ({
  musicBrainz: {
    searchReleasesPage: () =>
      new Promise<{ results: ReleaseCandidate[]; total: number }>((r) => {
        mockResolve = (results) => r({ results, total: results.length });
      }),
  },
}));

jest.mock('@/db/DbProvider', () => {
  const { createTestDb } = jest.requireActual('@/db/testing/testDb');
  const db = createTestDb();
  return { useDb: () => db };
});

const single: ReleaseCandidate = {
  mbid: 'r1',
  releaseGroupMbid: null,
  title: 'T',
  artistCredit: 'A',
  year: null,
  country: null,
  label: null,
  barcode: null,
  formats: ['CD'],
  trackCount: 1,
  thumbnailUrl: '',
};

test('jeden wynik otwiera podgląd', async () => {
  await render(<AddScreen />);
  mockResolve([single]);
  await new Promise((r) => setTimeout(r, 0));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/add/release/[mbid]', params: { mbid: 'r1' } });
});

test('po wyjściu z ekranu w trakcie wyszukiwania podgląd się nie otwiera', async () => {
  (router.push as jest.Mock).mockClear();
  const { unmount } = await render(<AddScreen />);
  await unmount();
  mockResolve([single]);
  await new Promise((r) => setTimeout(r, 0));
  expect(router.push).not.toHaveBeenCalled();
});
