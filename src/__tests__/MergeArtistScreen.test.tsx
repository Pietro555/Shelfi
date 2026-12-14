import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import { router as mockRouter } from 'expo-router';
import MergeArtistScreen from '@/app/merge-artist';
import { addAlbum, listShelf } from '@/shelf/repository';
import type { ShelfDb } from '@/db/types';

jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ name: 'Linkin Prak' }),
}));
const mockDeleted: (string | null)[] = [];
jest.mock('@/covers/coverFiles', () => ({ deleteCoverFile: (p: string | null) => mockDeleted.push(p) }));
let mockDb: ShelfDb;
jest.mock('@/db/DbProvider', () => ({ useDb: () => mockDb }));

beforeEach(() => {
  const { createTestDb } = jest.requireActual('@/db/testing/testDb');
  mockDb = createTestDb();
  mockDeleted.length = 0;
  jest.clearAllMocks();
  addAlbum(mockDb, {
    source: 'MANUAL',
    title: 'Live',
    artists: [{ artist: { name: 'Linkin Prak', imagePath: 'file:///dup.jpg' } }],
    tracks: [],
  });
  addAlbum(mockDb, {
    source: 'MUSICBRAINZ',
    title: 'Meteora',
    artists: [{ artist: { mbid: 'lp', name: 'Linkin Park', imagePath: 'file:///lp.jpg' } }],
    tracks: [],
  });
  addAlbum(mockDb, {
    source: 'MUSICBRAINZ',
    title: 'Abbey Road',
    artists: [{ artist: { mbid: 'b', name: 'The Beatles' } }],
    tracks: [],
  });
});

test('lista: podobny artysta na górze, z liczbą płyt; szukanie zawęża listę', async () => {
  await render(<MergeArtistScreen />);
  const rows = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
  expect(rows.slice(0, 2)).toEqual(['Linkin Park, 1 płyta', 'The Beatles, 1 płyta']);
  await fireEvent.changeText(screen.getByLabelText('Szukaj artysty'), 'beat');
  expect(screen.queryByLabelText('Linkin Park, 1 płyta')).toBeNull();
});

test('po potwierdzeniu łączy, usuwa zbędne zdjęcie i wraca do ekranu artysty', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
    buttons?.find((b) => b.text === 'Połącz')?.onPress?.();
  });
  await render(<MergeArtistScreen />);
  await fireEvent.press(screen.getByLabelText('Linkin Park, 1 płyta'));
  expect(alert).toHaveBeenCalledWith(
    'Połączyć artystów?',
    expect.stringContaining('„Linkin Prak” przejdą do „Linkin Park”'),
    expect.anything(),
  );
  expect(listShelf(mockDb).filter((i) => i.artistCredit === 'Linkin Park')).toHaveLength(2);
  expect(mockDeleted).toEqual(['file:///dup.jpg']);
  expect(mockRouter.dismissTo).toHaveBeenCalledWith({ pathname: '/artist/[name]', params: { name: 'Linkin Park' } });
  alert.mockRestore();
});
