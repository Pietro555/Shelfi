import { fireEvent, render, screen } from '@testing-library/react-native';

import { AlbumCover } from '@/shelf/components/AlbumCover';
import { ShelfGrid } from '@/shelf/components/ShelfGrid';
import type { ShelfItem } from '@/shelf/types';

const item: ShelfItem = {
  id: 'a1',
  title: 'Abbey Road',
  artistCredit: 'The Beatles',
  year: 1969,
  coverPath: null,
  format: 'CD',
  addedAt: 0,
  artistImagePath: null,
};

test('ShelfGrid pokazuje pustą półkę', async () => {
  await render(<ShelfGrid items={[]} onPress={jest.fn()} />);
  expect(screen.getByText('Twoja półka jest pusta')).toBeOnTheScreen();
});

test('ShelfGrid pokazuje tytuł oraz „Artysta · rok”, a dotknięcie wywołuje onPress z id', async () => {
  const onPress = jest.fn();
  await render(<ShelfGrid items={[item]} onPress={onPress} />);
  expect(screen.getByText('The Beatles · 1969')).toBeOnTheScreen();
  await fireEvent.press(screen.getAllByText('Abbey Road')[0]);
  expect(onPress).toHaveBeenCalledWith('a1');
});

test('AlbumCover bez okładki pokazuje zastępczy kafelek z tytułem', async () => {
  await render(<AlbumCover title="Abbey Road" coverPath={null} size={100} />);
  expect(screen.getByText('Abbey Road')).toBeOnTheScreen();
  expect(screen.queryByTestId('album-cover-image')).toBeNull();
});

test('AlbumCover z okładką pokazuje obraz', async () => {
  await render(<AlbumCover title="Abbey Road" coverPath="file:///cover.jpg" size={100} />);
  expect(screen.getByTestId('album-cover-image')).toBeOnTheScreen();
});

test('ShelfGrid nie rysuje kafelków od nowa przy nowej funkcji onPress; dotknięcie woła najnowszą', async () => {
  const meta = jest.requireActual('@/shelf/albumMeta');
  const spy = jest.spyOn(meta, 'artistYear');
  const second = { ...item, id: 'a2', title: 'Let It Be', year: 1970 };
  const first = jest.fn();
  await render(<ShelfGrid items={[item, second]} onPress={first} />);
  const afterFirst = spy.mock.calls.length;
  expect(afterFirst).toBe(2);

  const latest = jest.fn();
  await screen.rerender(<ShelfGrid items={[item, second]} onPress={latest} />);
  expect(spy.mock.calls.length).toBe(afterFirst);

  await screen.rerender(<ShelfGrid items={[item, second]} onPress={latest} selected={new Set(['a2'])} />);
  expect(spy.mock.calls.length).toBe(afterFirst + 1);

  await fireEvent.press(screen.getAllByText('Abbey Road')[0]);
  expect(latest).toHaveBeenCalledWith('a1');
  expect(first).not.toHaveBeenCalled();
  spy.mockRestore();
});
