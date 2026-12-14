import {
  activeFilterCount,
  decadeLabel,
  decadeOf,
  decadeOptions,
  DEFAULT_FILTER,
  filterSummary,
  genreOptions,
} from '../filterShelf';
import type { ShelfItem } from '../types';

function item(id: string, year: number | null, genres: string[] | null = null): ShelfItem {
  return {
    id,
    title: id,
    artistCredit: 'A',
    year,
    addedAt: 0,
    format: 'CD',
    coverPath: null,
    artistImagePath: null,
    genres,
  };
}

test('decadeOf: rok → początek dekady', () => {
  expect(decadeOf(1969)).toBe(1960);
  expect(decadeOf(1990)).toBe(1990);
  expect(decadeOf(2009)).toBe(2000);
});

test('decadeLabel: „lata 90.” do 1999, potem „lata 2000”', () => {
  expect(decadeLabel(1960)).toBe('lata 60.');
  expect(decadeLabel(1990)).toBe('lata 90.');
  expect(decadeLabel(2000)).toBe('lata 2000');
  expect(decadeLabel(2020)).toBe('lata 2020');
  expect(decadeLabel(1890)).toBe('lata 1890');
});

test('decadeOptions: tylko dekady z półki rosnąco i „Bez roku”, gdy są płyty bez roku', () => {
  expect(decadeOptions([item('a', 1994), item('b', 1969), item('c', 1991)])).toEqual({
    decades: [1960, 1990],
    hasNoYear: false,
  });
  expect(decadeOptions([item('a', null)])).toEqual({ decades: [], hasNoYear: true });
});

test('genreOptions: gatunki z półki od najczęstszego, przy remisie alfabetycznie', () => {
  const items = [
    item('a', 1990, ['rock', 'pop']),
    item('b', 1990, ['Rock']),
    item('c', 1990, ['jazz']),
    item('d', 1990, null),
    item('e', 1990, []),
  ];
  expect(genreOptions(items)).toEqual(['rock', 'jazz', 'pop']);
});

test('activeFilterCount liczy format, gatunek, dekadę i sortowanie inne niż domyślne', () => {
  expect(activeFilterCount(DEFAULT_FILTER)).toBe(0);
  expect(activeFilterCount({ ...DEFAULT_FILTER, query: 'x', view: 'artists' })).toBe(0);
  expect(activeFilterCount({ ...DEFAULT_FILTER, format: 'CD', genre: 'rock', decade: 'NONE', sort: 'year' })).toBe(4);
});

test('filterSummary: krótki opis aktywnych filtrów', () => {
  expect(filterSummary(DEFAULT_FILTER)).toBe('');
  expect(filterSummary({ ...DEFAULT_FILTER, format: 'VINYL', genre: 'rock', decade: 1990 })).toBe(
    'Winyle · rock · lata 90.',
  );
  expect(filterSummary({ ...DEFAULT_FILTER, decade: 'NONE', sort: 'added' })).toBe('Bez roku · Ostatnio dodane');
});

test('„Tylko ulubione” liczy się jako filtr i trafia do podsumowania', () => {
  expect(activeFilterCount({ ...DEFAULT_FILTER, favoritesOnly: true })).toBe(1);
  expect(filterSummary({ ...DEFAULT_FILTER, favoritesOnly: true, format: 'CD' })).toBe('Ulubione · CD');
});
