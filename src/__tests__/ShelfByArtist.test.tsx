import { fireEvent, render, screen } from '@testing-library/react-native';

import { ShelfByArtist } from '@/shelf/components/ShelfByArtist';
import { groupByArtist } from '@/shelf/groupByArtist';
import type { ShelfItem } from '@/shelf/types';

const item = (id: string, title: string, artistCredit: string, year: number | null = null): ShelfItem => ({
  id,
  title,
  artistCredit,
  year,
  coverPath: null,
  format: 'CD',
  addedAt: 0,
  artistImagePath: null,
});

const items = [
  item('m', 'Meteora', 'Linkin Park', 2003),
  item('h', 'Hybrid Theory', 'Linkin Park', 2000),
  item('l', 'Living Things', 'Linkin Park', 2012),
  item('g', 'The Greatest Hits', '3 Doors Down', 2012),
];

test('artysta z kilkoma płytami: karta z nazwą i liczbą płyt; stuknięcie miniatury otwiera płytę', async () => {
  const onPress = jest.fn();
  await render(<ShelfByArtist groups={groupByArtist(items)} onPress={onPress} />);
  expect(screen.getByText('Linkin Park')).toBeTruthy();
  expect(screen.getByText('3 płyty')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Hybrid Theory'));
  expect(onPress).toHaveBeenCalledWith('h');
});

test('artysta z jedną płytą: wiersz z tytułem i „rok · format”', async () => {
  const onPress = jest.fn();
  await render(<ShelfByArtist groups={groupByArtist(items)} onPress={onPress} />);
  expect(screen.getByText('2012 · CD')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('3 Doors Down – The Greatest Hits'));
  expect(onPress).toHaveBeenCalledWith('g');
});

test('odmiana: 5 płyt, 12 płyt, 22 płyty', async () => {
  const { albumCountLabel } = jest.requireActual('@/shelf/components/ShelfByArtist');
  expect([albumCountLabel(5), albumCountLabel(12), albumCountLabel(22)]).toEqual(['5 płyt', '12 płyt', '22 płyty']);
});

test('stuknięcie w artystę (karta i wiersz pojedynczej płyty) otwiera ekran artysty', async () => {
  const onArtistPress = jest.fn();
  await render(<ShelfByArtist groups={groupByArtist(items)} onPress={jest.fn()} onArtistPress={onArtistPress} />);
  await fireEvent.press(screen.getByLabelText('Artysta: Linkin Park'));
  await fireEvent.press(screen.getByLabelText('Artysta: 3 Doors Down'));
  expect(onArtistPress.mock.calls).toEqual([['Linkin Park'], ['3 Doors Down']]);
});

test('ta sama płyta u dwóch artystów: dwa wiersze, każdy prowadzi do swojego artysty', async () => {
  const onArtistPress = jest.fn();
  const error = jest.spyOn(console, 'error').mockImplementation(() => {});
  const shared: ShelfItem = {
    ...item('u', 'Under Pressure', 'Queen & David Bowie', 1981),
    artists: [
      { name: 'Queen', imagePath: null },
      { name: 'David Bowie', imagePath: null },
    ],
  };
  await render(<ShelfByArtist groups={groupByArtist([shared])} onPress={jest.fn()} onArtistPress={onArtistPress} />);
  await fireEvent.press(screen.getByLabelText('Artysta: Queen'));
  await fireEvent.press(screen.getByLabelText('Artysta: David Bowie'));
  expect(onArtistPress.mock.calls).toEqual([['Queen'], ['David Bowie']]);
  // Powtórzone klucze wierszy React zgłasza przez console.error.
  expect(error).not.toHaveBeenCalled();
  error.mockRestore();
});
