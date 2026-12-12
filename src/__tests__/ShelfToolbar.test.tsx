import { fireEvent, render, screen } from '@testing-library/react-native';

import { ShelfToolbar } from '@/shelf/components/ShelfToolbar';
import type { ShelfFilter } from '@/shelf/filterShelf';

const value: ShelfFilter = { query: '', format: 'ALL', sort: 'artist', view: 'grid' };

test('wpisanie tekstu zmienia query', async () => {
  const onChange = jest.fn();
  await render(<ShelfToolbar value={value} onChange={onChange} count={3} />);
  await fireEvent.changeText(screen.getByPlaceholderText('Szukaj na półce'), 'kult');
  expect(onChange).toHaveBeenCalledWith({ ...value, query: 'kult' });
});

test('„Winyle” ustawia format VINYL, „Rok” sortowanie po roku', async () => {
  const onChange = jest.fn();
  await render(<ShelfToolbar value={value} onChange={onChange} count={3} />);
  await fireEvent.press(screen.getByText('Winyle'));
  expect(onChange).toHaveBeenCalledWith({ ...value, format: 'VINYL' });
  await fireEvent.press(screen.getByText('Rok'));
  expect(onChange).toHaveBeenCalledWith({ ...value, sort: 'year' });
});

test('pokazuje liczbę płyt', async () => {
  await render(<ShelfToolbar value={value} onChange={() => {}} count={3} />);
  expect(screen.getByText('Płyt: 3')).toBeTruthy();
});

test('„Artyści” przełącza widok', async () => {
  const onChange = jest.fn();
  await render(<ShelfToolbar value={{ ...value, view: 'grid' }} onChange={onChange} count={3} />);
  await fireEvent.press(screen.getByText('Artyści'));
  expect(onChange).toHaveBeenCalledWith({ ...value, view: 'artists' });
});
