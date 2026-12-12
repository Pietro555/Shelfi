import { filterShelf, type ShelfFilter } from '../filterShelf';
import type { ShelfItem } from '../types';

function item(
  id: string,
  title: string,
  artistCredit: string,
  year: number | null,
  addedAt: number,
  format: ShelfItem['format'] = 'CD',
): ShelfItem {
  return { id, title, artistCredit, year, addedAt, format, coverPath: null, artistImagePath: null };
}

const items: ShelfItem[] = [
  item('abbey', 'Abbey Road', 'The Beatles', 1969, 3),
  item('zolw', 'Żółw', 'KULT', 1994, 1),
  item('help', 'Help!', 'The Beatles', 1965, 2, 'VINYL'),
  item('none', 'Bez roku', 'Anonim', null, 4),
];

const all: ShelfFilter = { query: '', format: 'ALL', sort: 'artist', view: 'grid' };
const ids = (r: ShelfItem[]) => r.map((i) => i.id);

test('puste zapytanie i ALL zwracają wszystko w kolejności artysty', () => {
  expect(ids(filterShelf(items, all))).toEqual(['none', 'zolw', 'help', 'abbey']);
});

test('zapytanie bez polskich znaków i wielkości liter: „zolw” → „Żółw”, „kult” → „KULT”', () => {
  expect(ids(filterShelf(items, { ...all, query: 'zolw' }))).toEqual(['zolw']);
  expect(ids(filterShelf(items, { ...all, query: 'kult' }))).toEqual(['zolw']);
});

test('kilka słów: każde musi pasować (tytuł lub artysta)', () => {
  expect(ids(filterShelf(items, { ...all, query: 'beatles abbey' }))).toEqual(['abbey']);
});

test('filtr formatu VINYL zostawia tylko winyle', () => {
  expect(ids(filterShelf(items, { ...all, format: 'VINYL' }))).toEqual(['help']);
});

test('sort year: rosnąco, bez roku na końcu', () => {
  expect(ids(filterShelf(items, { ...all, sort: 'year' }))).toEqual(['help', 'abbey', 'zolw', 'none']);
});

test('sort added: najnowsze pierwsze', () => {
  expect(ids(filterShelf(items, { ...all, sort: 'added' }))).toEqual(['none', 'abbey', 'help', 'zolw']);
});

test('sort title', () => {
  expect(ids(filterShelf(items, { ...all, sort: 'title' }))).toEqual(['abbey', 'none', 'help', 'zolw']);
});
