import { fireEvent, render, screen } from '@testing-library/react-native';
import { FlatList } from 'react-native';

// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import ShelfScreen from '@/app/index';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  Stack: { Screen: ({ options }: { options?: { headerRight?: () => unknown } }) => options?.headerRight?.() ?? null },
  useFocusEffect: (cb: () => void) => jest.requireActual('react').useEffect(cb, []),
}));

jest.mock('expo-sqlite/kv-store', () => ({
  Storage: { getItemSync: () => null, setItemSync: () => {} },
}));

// 13 płyt: artyści A01…A07 (litera A) i M01…M06 (litera M).
jest.mock('@/db/DbProvider', () => {
  const { createTestDb } = jest.requireActual('@/db/testing/testDb');
  const { addAlbum } = jest.requireActual('@/shelf/repository');
  const db = createTestDb();
  for (let i = 1; i <= 13; i++) {
    const name = i <= 7 ? `A${String(i).padStart(2, '0')}` : `M${String(i).padStart(2, '0')}`;
    addAlbum(db, {
      source: 'MANUAL',
      title: `Album ${i}`,
      year: 2000 + i,
      artists: [{ artist: { name } }],
      tracks: [],
    });
  }
  return { useDb: () => db };
});

function pressLetter(bar: ReturnType<typeof screen.getByTestId>, letter: string) {
  const index = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].indexOf(letter);
  return fireEvent(bar, 'responderGrant', { nativeEvent: { locationY: index * 10 + 5 } });
}

test('litera w indeksie przewija siatkę do wiersza pierwszej płyty, a listę do pozycji', async () => {
  const scrollToIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation(() => {});
  await render(<ShelfScreen />);
  const bar = screen.getByTestId('alpha-index');
  await fireEvent(bar, 'layout', { nativeEvent: { layout: { height: 270 } } });

  await pressLetter(bar, 'M');
  // Siatka ma 2 kolumny: 8. płyta (indeks 7) jest w wierszu 3.
  expect(scrollToIndex).toHaveBeenLastCalledWith({ index: 3, animated: false });
  await fireEvent(bar, 'responderRelease', { nativeEvent: {} });

  await fireEvent.press(screen.getByLabelText('Widok kompaktowy'));
  await pressLetter(screen.getByTestId('alpha-index'), 'M');
  expect(scrollToIndex).toHaveBeenLastCalledWith({ index: 7, animated: false });
  scrollToIndex.mockRestore();
});
