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
