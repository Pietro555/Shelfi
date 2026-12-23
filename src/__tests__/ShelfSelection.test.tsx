import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Alert } from 'react-native';

import ShelfScreen from '@/app/index';
import { UndoDeleteBar } from '@/shelf/components/UndoDeleteBar';
import { getAlbum, listShelf } from '@/shelf/repository';
import { seedSampleData } from '@/shelf/sampleData';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  Link: () => null,
  // Nagłówek renderowany w teście: tytuł i ikony.
  Stack: {
    Screen: ({ options }: { options?: { title?: string; headerRight?: () => unknown } }) => {
      const { Text } = jest.requireActual('react-native');
      const React = jest.requireActual('react');
      return React.createElement(
        React.Fragment,
        null,
        React.createElement(Text, null, options?.title),
        options?.headerRight?.(),
      );
    },
  },
  useFocusEffect: (cb: () => void) => jest.requireActual('react').useEffect(cb, []),
}));

jest.mock('expo-sqlite/kv-store', () => {
  const data: Record<string, string> = {};
  return {
    Storage: {
      getItemSync: (k: string) => data[k] ?? null,
      setItemSync: (k: string, v: string) => void (data[k] = v),
    },
  };
});

jest.mock('@/covers/coverFiles', () => ({ deleteCoverFile: jest.fn() }));

jest.mock('@/db/DbProvider', () => {
  const { createTestDb } = jest.requireActual('@/db/testing/testDb');
  const { seedSampleData } = jest.requireActual('@/shelf/sampleData');
  const db = createTestDb();
  seedSampleData(db);
  return { useDb: () => db };
});

const db = jest.requireMock('@/db/DbProvider').useDb();
const idOf = (title: string) => listShelf(db).find((a) => a.title === title)!.id;
const WALL = 'Pink Floyd – The Wall';
const ABBEY = 'The Beatles – Abbey Road';

test('długie przytrzymanie włącza zaznaczanie, stuknięcie przełącza zamiast otwierać, ✕ kończy', async () => {
  const { router } = jest.requireMock('expo-router');
  await render(<ShelfScreen />);
  expect(screen.queryByTestId('selection-bar')).toBeNull();
  await fireEvent(screen.getByRole('button', { name: WALL }), 'longPress');
  expect(screen.getByText('Zaznaczono: 1')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: WALL })).toBeSelected();
  expect(screen.getByTestId('selection-bar')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: ABBEY }));
  expect(screen.getByText('Zaznaczono: 2')).toBeOnTheScreen();
  expect(router.push).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('Zaznacz wszystkie widoczne'));
  expect(screen.getByText('Zaznaczono: 3')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Zakończ zaznaczanie'));
  expect(screen.queryByTestId('selection-bar')).toBeNull();
  expect(screen.getByText('Shelfi')).toBeOnTheScreen();
});

test('zmiana formatu zaznaczonych płyt na CD', async () => {
  await render(<ShelfScreen />);
  await fireEvent(screen.getByRole('button', { name: WALL }), 'longPress');
  await fireEvent.press(screen.getByRole('button', { name: ABBEY }));
  await fireEvent.press(screen.getByRole('button', { name: 'Format' }));
  await fireEvent.press(screen.getByRole('button', { name: 'CD' }));
  expect(screen.getByText('Zmieniono format na CD: 1 płyta')).toBeOnTheScreen();
  expect(screen.queryByTestId('selection-bar')).toBeNull();
  const wall = getAlbum(db, idOf('The Wall'))!;
  expect(wall.format).toBe('CD');
  expect(wall.tracks.every((t) => t.side === null)).toBe(true);
});

test('gatunki: dodanie i usunięcie z zaznaczonych', async () => {
  await render(<ShelfScreen />);
  await fireEvent(screen.getByRole('button', { name: ABBEY }), 'longPress');
  await fireEvent.press(screen.getByRole('button', { name: 'Gatunek' }));
  await fireEvent.changeText(screen.getByLabelText('Gatunki'), 'beat');
  await fireEvent.press(screen.getByRole('button', { name: 'Dodaj' }));
  expect(screen.getByText('Zmieniono gatunki: 1 płyta')).toBeOnTheScreen();
  expect(getAlbum(db, idOf('Abbey Road'))!.genres).toEqual(['rock', 'pop', 'beat']);

  await fireEvent(screen.getByRole('button', { name: ABBEY }), 'longPress');
  await fireEvent.press(screen.getByRole('button', { name: 'Gatunek' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Usuń gatunek pop' }));
  expect(getAlbum(db, idOf('Abbey Road'))!.genres).toEqual(['rock', 'beat']);
});

test('usuwanie wymaga potwierdzenia, usuwa zaznaczone, a „Cofnij” przywraca je na półkę', async () => {
  const alert = jest.spyOn(Alert, 'alert');
  await render(
    <>
      <ShelfScreen />
      <UndoDeleteBar />
    </>,
  );
  await fireEvent(screen.getByRole('button', { name: WALL }), 'longPress');
  await fireEvent.press(screen.getByRole('button', { name: ABBEY }));
  const bar = screen.getByTestId('selection-bar');
  await fireEvent.press(within(bar).getByRole('button', { name: 'Usuń' }));
  expect(alert).toHaveBeenCalledWith('Usunąć 2 płyty z półki?', expect.any(String), expect.any(Array));
  expect(listShelf(db)).toHaveLength(3);
  const buttons = alert.mock.calls[0][2]!;
  await act(async () => buttons.find((b) => b.text === 'Usuń')!.onPress!());
  expect(listShelf(db).map((a) => a.title)).toEqual(['Demo z piwnicy']);
  expect(screen.getByText('Usunięto: 2 płyty')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: WALL })).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Cofnij usunięcie' }));
  expect(listShelf(db)).toHaveLength(3);
  expect(screen.getByRole('button', { name: WALL })).toBeOnTheScreen();
  expect(screen.queryByText('Usunięto: 2 płyty')).toBeNull();
});

test('zaznaczanie działa też na grzbietach', async () => {
  const { Storage } = jest.requireMock('expo-sqlite/kv-store');
  Storage.setItemSync('shelfi.shelfStyle', 'spines');
  await render(<ShelfScreen />);
  const demo = screen.getByRole('button', { name: 'Zespół Znajomych – Demo z piwnicy' });
  await fireEvent(demo, 'longPress');
  expect(screen.getByRole('button', { name: 'Zespół Znajomych – Demo z piwnicy' })).toBeSelected();
  expect(screen.getByTestId('selection-mark')).toBeOnTheScreen();
  Storage.setItemSync('shelfi.shelfStyle', 'basic');
});

test('w widoku „Artyści” przytrzymanie zaznacza płytę, a artysta jest wtedy nieaktywny', async () => {
  await render(<ShelfScreen />);
  await fireEvent.press(screen.getByText('Artyści'));
  expect(screen.getByRole('button', { name: 'Artysta: Zespół Znajomych' })).toBeOnTheScreen();
  await fireEvent(screen.getByRole('button', { name: 'Zespół Znajomych – Demo z piwnicy' }), 'longPress');
  expect(screen.getByText('Zaznaczono: 1')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Artysta: Zespół Znajomych' })).toBeNull();
});

test('„Przesuń” stawia zaznaczone płyty przed stukniętą i włącza „Moja kolejność”', async () => {
  seedSampleData(db);
  const [first, second] = listShelf(db);
  const FIRST = `${first.artistCredit} – ${first.title}`;
  const SECOND = `${second.artistCredit} – ${second.title}`;
  await render(<ShelfScreen />);
  const order = () =>
    listShelf(db)
      .filter((a) => a.shelfOrder != null)
      .sort((a, b) => a.shelfOrder! - b.shelfOrder!)
      .map((a) => a.title);
  await fireEvent(screen.getByRole('button', { name: SECOND }), 'longPress');
  await fireEvent.press(screen.getByRole('button', { name: 'Przesuń' }));
  expect(screen.getByText('Przesuń: 1')).toBeOnTheScreen();
  expect(screen.getByTestId('move-bar')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: FIRST }));
  expect(screen.getByText('Przesunięto: 1 płyta')).toBeOnTheScreen();
  expect(screen.queryByTestId('move-bar')).toBeNull();
  const titles = order();
  expect(titles.indexOf(second.title)).toBe(titles.indexOf(first.title) - 1);

  await fireEvent(screen.getByRole('button', { name: SECOND }), 'longPress');
  await fireEvent.press(screen.getByRole('button', { name: 'Przesuń' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Anuluj przesuwanie' }));
  expect(screen.getByTestId('selection-bar')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Przesuń' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Na koniec' }));
  expect(order().at(-1)).toBe(second.title);
});
