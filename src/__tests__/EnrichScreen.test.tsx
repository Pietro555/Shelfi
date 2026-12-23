import { act, fireEvent, render, screen } from '@testing-library/react-native';

import EnrichScreen from '@/app/enrich';
import { fillAllRunner } from '@/enrich/fillAll';
import { resetOfflineModeCache, setOfflineMode } from '@/offline/offlineMode';
import { addAlbum } from '@/shelf/repository';

jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, router: { push: jest.fn() } }));
jest.mock('@/db/DbProvider', () => {
  const db = jest.requireActual('@/db/testing/testDb').createTestDb();
  return { useDb: () => db };
});
const mockCover = jest.fn();
jest.mock('@/enrich/services', () => ({
  fillAllDeps: {
    downloadCover: () => mockCover(),
    discardCover: () => {},
    findDiscImage: async () => null,
    downloadDiscImage: async () => null,
    getRelease: async () => ({ title: 'T', source: 'MUSICBRAINZ', genres: ['pop'], artists: [], tracks: [] }),
    getReleaseGroupGenres: async () => [],
    getReleaseGroupLinks: async () => ({ spotifyUrl: null, youtubeUrl: null }),
    fetchBio: async () => null,
    downloadArtistImage: async () => null,
  },
}));

const db = jest.requireMock('@/db/DbProvider').useDb();

afterEach(() => resetOfflineModeCache());

test('w trybie offline przycisk jest wyłączony', async () => {
  setOfflineMode(true, null);
  await render(<EnrichScreen />);
  expect(screen.getByRole('button', { name: /Uzupełnij wszystko/ })).toBeDisabled();
});

test('jeden przycisk: postęp, „Przerwij” i podsumowanie widoczne także po ponownym otwarciu ekranu', async () => {
  for (const n of ['1', '2']) {
    addAlbum(db, { mbid: n, source: 'MUSICBRAINZ', title: n, artists: [], tracks: [] });
  }
  let finish!: (path: string) => void;
  mockCover.mockImplementation(() => new Promise((r) => (finish = r)));
  const view = await render(<EnrichScreen />);
  await fireEvent.press(screen.getByText('Uzupełnij wszystko'));
  expect(screen.getByText('Okładki: 0 z 2')).toBeTruthy();
  await view.unmount();

  await render(<EnrichScreen />);
  await fireEvent.press(screen.getByText('Przerwij'));
  expect(screen.getByText('Kończę bieżącą płytę…')).toBeTruthy();
  await act(async () => {
    finish('/c.jpg');
    await fillAllRunner.start(db, undefined as never);
  });
  expect(screen.getByText('Przerwano. Uzupełniono: okładki 1.')).toBeTruthy();
  expect(screen.getByText('Uzupełnij wszystko')).toBeTruthy();
  expect(mockCover).toHaveBeenCalledTimes(1);
});
