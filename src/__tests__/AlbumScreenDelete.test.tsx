import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import AlbumScreen from '@/app/album/[id]/index';
import ArtistScreen from '@/app/artist/[name]';
import { deleteCoverFile } from '@/covers/coverFiles';
import { UndoDeleteBar } from '@/shelf/components/UndoDeleteBar';
import { UNDO_DELETE_MS } from '@/shelf/pendingDelete';
import { resetChangeTracking, startChangeTracking } from '@/db/changes';
import { albums } from '@/db/schema';
import { addAlbum, listShelf } from '@/shelf/repository';

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (cb: () => void) => jest.requireActual('react').useEffect(cb, [cb]),
}));
jest.mock('@/covers/coverFiles', () => ({ deleteCoverFile: jest.fn() }));
jest.mock('@/preview/services', () => ({ previewDeps: {} }));
jest.mock('@/preview/useTrackPreviews', () => {
  const previews = { state: { kind: 'none' }, stop: () => {}, toggle: () => {} };
  return { useTrackPreviews: () => previews };
});
jest.mock('@/shelf/components/AlbumDetailsView', () => ({
  AlbumDetailsView: ({ album, onDelete }: { album: { coverPath: string | null }; onDelete: () => void }) => {
    const { Text } = jest.requireActual('react-native');
    const { createElement, Fragment } = jest.requireActual('react');
    return createElement(
      Fragment,
      null,
      createElement(Text, { onPress: onDelete }, 'Usuń album'),
      createElement(Text, null, `Okładka: ${album.coverPath}`),
    );
  },
}));
jest.mock('@/artist/useDiscography', () => ({ useDiscography: () => ({ state: { kind: 'idle' }, retry: () => {} }) }));
jest.mock('@/artist/components/ArtistView', () => ({
  ArtistView: ({ shelf }: { shelf: { albums: unknown[] } }) => {
    const { Text } = jest.requireActual('react-native');
    return jest.requireActual('react').createElement(Text, null, `Płyty artysty: ${shelf.albums.length}`);
  },
}));
jest.mock('@/db/DbProvider', () => {
  const db = jest.requireActual('@/db/testing/testDb').createTestDb();
  return { useDb: () => db };
});

const db = jest.requireMock('@/db/DbProvider').useDb();

async function deleteFromAlbumScreen() {
  const alert = jest.spyOn(Alert, 'alert');
  await fireEvent.press(screen.getByText('Usuń album'));
  await act(async () => alert.mock.lastCall![2]!.find((b) => b.text === 'Usuń')!.onPress!());
}

beforeEach(() => {
  jest.useFakeTimers();
  mockParams = {
    id: addAlbum(db, {
      source: 'MANUAL',
      title: 'Spokojnie',
      coverPath: 'file:///okladka.jpg',
      artists: [{ artist: { name: 'Kult' } }],
      tracks: [],
    }),
    name: 'Kult',
  };
});
afterEach(() => jest.useRealTimers());

test('usunięcie z ekranu płyty: ekran się zamyka, „Cofnij” znika po czasie i wtedy kasuje okładkę', async () => {
  await render(
    <>
      <AlbumScreen />
      <UndoDeleteBar />
    </>,
  );
  await deleteFromAlbumScreen();
  expect(router.back).toHaveBeenCalled();
  expect(listShelf(db)).toHaveLength(0);
  expect(screen.getByText('Usunięto: Spokojnie')).toBeOnTheScreen();
  expect(deleteCoverFile).not.toHaveBeenCalled();
  await act(async () => {
    jest.advanceTimersByTime(UNDO_DELETE_MS);
  });
  expect(screen.queryByText('Usunięto: Spokojnie')).toBeNull();
  expect(deleteCoverFile).toHaveBeenCalledWith('file:///okladka.jpg');
});

test('cofnięcie na ekranie artysty od razu pokazuje przywróconą płytę', async () => {
  await render(<AlbumScreen />);
  await deleteFromAlbumScreen();
  await screen.unmount();
  await render(
    <>
      <ArtistScreen />
      <UndoDeleteBar />
    </>,
  );
  expect(screen.getByText('Płyty artysty: 0')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Cofnij usunięcie' }));
  expect(screen.getByText('Płyty artysty: 1')).toBeOnTheScreen();
});

test('otwarty ekran płyty pokazuje obrazy, które doszły w tle, bez wychodzenia i wracania', async () => {
  let emit!: (e: { tableName: string }) => void;
  startChangeTracking((listener) => (emit = listener));
  await render(<AlbumScreen />);
  expect(screen.getByText('Okładka: file:///okladka.jpg')).toBeTruthy();
  db.update(albums).set({ coverPath: 'file:///nowa.jpg' }).run();
  await act(async () => {
    emit({ tableName: 'albums' });
    jest.advanceTimersByTime(200);
  });
  expect(screen.getByText('Okładka: file:///nowa.jpg')).toBeTruthy();
  resetChangeTracking();
});
