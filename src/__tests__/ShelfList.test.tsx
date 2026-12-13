import { fireEvent, render, screen } from '@testing-library/react-native';

import { ShelfList } from '@/shelf/components/ShelfList';
import type { ShelfItem } from '@/shelf/types';

const item: ShelfItem = {
  id: 'a1',
  title: 'The Wall',
  artistCredit: 'Pink Floyd',
  year: 1979,
  coverPath: null,
  format: 'VINYL',
  addedAt: 0,
  artistImagePath: null,
};

test('ShelfList pokazuje tytuł i „Artysta · rok · format”, dotknięcie wywołuje onPress z id', async () => {
  const onPress = jest.fn();
  await render(<ShelfList items={[item]} onPress={onPress} />);
  expect(screen.getByText('Pink Floyd · 1979 · Winyl')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Pink Floyd – The Wall'));
  expect(onPress).toHaveBeenCalledWith('a1');
});

test('ShelfList pokazuje tekst pustej listy', async () => {
  await render(<ShelfList items={[]} onPress={jest.fn()} emptyText="Nic nie pasuje do wyszukiwania" />);
  expect(screen.getByText('Nic nie pasuje do wyszukiwania')).toBeOnTheScreen();
});
