import {
  SHELF_BOARD,
  SPINE_PALETTE,
  shelfRowHeight,
  shelfRows,
  spineColor,
  spineHeight,
  spineMark,
  spinesPerShelf,
  SPINE_GAP,
  SPINE_WIDTH,
} from '../spines';

test('kolor grzbietu z palety, ten sam dla artysty niezależnie od wielkości liter i ogonków', () => {
  const color = spineColor('Budka Suflera');
  expect(SPINE_PALETTE).toContain(color);
  expect(spineColor('budka suflera')).toBe(color);
  expect(spineColor('Żółw')).toBe(spineColor('zolw'));
});

test('różni artyści dostają różne kolory (rozkład po palecie)', () => {
  const artists = ['ABBA', 'AC/DC', 'Adele', 'Air', 'Beatles', 'Björk', 'Bowie', 'Coldplay', 'Doors', 'Dżem'];
  expect(new Set(artists.map(spineColor)).size).toBeGreaterThan(4);
});

test('winyl jest wyższy od CD, Inne jak CD', () => {
  expect(spineHeight('VINYL')).toBeGreaterThan(spineHeight('CD'));
  expect(spineHeight('OTHER')).toBe(spineHeight('CD'));
});

test('skrót formatu na grzbiecie', () => {
  expect(spineMark('CD')).toBe('CD');
  expect(spineMark('VINYL')).toBe('LP');
  expect(spineMark('OTHER')).toBe('');
});

test('liczba grzbietów na desce z szerokości, co najmniej 1', () => {
  expect(spinesPerShelf(10 * SPINE_WIDTH + 9 * SPINE_GAP)).toBe(10);
  expect(spinesPerShelf(10 * SPINE_WIDTH + 9 * SPINE_GAP - 1)).toBe(9);
  expect(spinesPerShelf(5)).toBe(1);
});

test('podział płyt na deski', () => {
  expect(shelfRows([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  expect(shelfRows([], 3)).toEqual([]);
});

test('wysokość deski z najwyższego grzbietu', () => {
  expect(shelfRowHeight([{ format: 'CD' }])).toBe(spineHeight('CD') + SHELF_BOARD);
  expect(shelfRowHeight([{ format: 'CD' }, { format: 'VINYL' }])).toBe(spineHeight('VINYL') + SHELF_BOARD);
});
