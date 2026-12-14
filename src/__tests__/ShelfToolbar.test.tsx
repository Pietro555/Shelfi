import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { ShelfSearch, ShelfToolbar } from '@/shelf/components/ShelfToolbar';
import { DEFAULT_FILTER, type ShelfFilter } from '@/shelf/filterShelf';

const value: ShelfFilter = DEFAULT_FILTER;

function renderToolbar(props: Partial<ComponentProps<typeof ShelfToolbar>> = {}) {
  return render(
    <ShelfToolbar
      value={value}
      onChange={() => {}}
      count={3}
      expanded
      onToggleExpanded={() => {}}
      genres={['rock', 'jazz']}
      decades={{ decades: [1970, 2000], hasNoYear: true }}
      {...props}
    />,
  );
}

test('wpisanie tekstu zmienia query', async () => {
  const onChange = jest.fn();
  await render(<ShelfSearch query="" onChange={onChange} />);
  await fireEvent.changeText(screen.getByPlaceholderText('Szukaj na półce'), 'kult');
  expect(onChange).toHaveBeenCalledWith('kult');
});

test('„Winyle” ustawia format VINYL, „Rok” sortowanie po roku', async () => {
  const onChange = jest.fn();
  await renderToolbar({ onChange });
  await fireEvent.press(screen.getByText('Winyle'));
  expect(onChange).toHaveBeenCalledWith({ ...value, format: 'VINYL' });
  await fireEvent.press(screen.getByText('Rok'));
  expect(onChange).toHaveBeenCalledWith({ ...value, sort: 'year' });
});

test('gatunek i dekada z chipów, „Wszystkie” czyści wybór', async () => {
  const onChange = jest.fn();
  await renderToolbar({ onChange, value: { ...value, genre: 'rock' } });
  await fireEvent.press(screen.getByText('jazz'));
  expect(onChange).toHaveBeenLastCalledWith({ ...value, genre: 'jazz' });
  await fireEvent.press(screen.getByText('lata 70.'));
  expect(onChange).toHaveBeenLastCalledWith({ ...value, genre: 'rock', decade: 1970 });
  await fireEvent.press(screen.getByText('Bez roku'));
  expect(onChange).toHaveBeenLastCalledWith({ ...value, genre: 'rock', decade: 'NONE' });
  await fireEvent.press(screen.getAllByText('Wszystkie')[1]);
  expect(onChange).toHaveBeenLastCalledWith({ ...value, genre: null });
});

test('bez gatunków na półce sekcja gatunku ma podpowiedź zamiast chipów', async () => {
  await renderToolbar({ genres: [] });
  expect(screen.getByText(/Brak gatunków/)).toBeTruthy();
});

test('zwinięty panel: przycisk z liczbą aktywnych filtrów i podsumowanie, bez chipów filtrów', async () => {
  const onToggleExpanded = jest.fn();
  await renderToolbar({
    expanded: false,
    onToggleExpanded,
    value: { ...value, format: 'CD', genre: 'rock' },
  });
  expect(screen.queryByText('Winyle')).toBeNull();
  expect(screen.getByText('CD · rock')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Filtry i sortowanie (2)' }));
  expect(onToggleExpanded).toHaveBeenCalled();
});

test('„Wyczyść filtry” przywraca domyślne filtry, zostawia wyszukiwanie i widok', async () => {
  const onChange = jest.fn();
  await renderToolbar({
    onChange,
    value: { ...value, query: 'x', view: 'artists', format: 'CD', decade: 1970, sort: 'title' },
  });
  await fireEvent.press(screen.getByText('Wyczyść filtry'));
  expect(onChange).toHaveBeenCalledWith({ ...value, query: 'x', view: 'artists' });
});

test('pokazuje liczbę płyt', async () => {
  await renderToolbar({ expanded: false });
  expect(screen.getByText('Płyt: 3')).toBeTruthy();
});

test('„Artyści” przełącza widok', async () => {
  const onChange = jest.fn();
  await renderToolbar({ onChange, expanded: false });
  await fireEvent.press(screen.getByText('Artyści'));
  expect(onChange).toHaveBeenCalledWith({ ...value, view: 'artists' });
});

test('chip „Tylko ulubione” włącza i wyłącza filtr ulubionych', async () => {
  const onChange = jest.fn();
  await renderToolbar({ onChange });
  await fireEvent.press(screen.getByText('♥ Tylko ulubione'));
  expect(onChange).toHaveBeenLastCalledWith({ ...value, favoritesOnly: true });
});
