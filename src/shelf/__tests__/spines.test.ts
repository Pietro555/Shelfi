import {
  packShelfRows,
  rowIndexes,
  shadeColor,
  SHELF_BOARD,
  SPINE_PALETTE,
  shelfRowHeight,
  spineColor,
  spineHeight,
  spineMark,
  SPINE_GAP,
  spineWidth,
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

test('winyl (kartonowa okładka) cieńszy od pudełka CD, Inne jak CD', () => {
  expect(spineWidth('CD')).toBe(30);
  expect(spineWidth('VINYL')).toBe(20);
  expect(spineWidth('OTHER')).toBe(30);
});

describe('packShelfRows', () => {
  const cd = { format: 'CD' as const };
  const lp = { format: 'VINYL' as const };
  const w = (n: number) => n * spineWidth('CD') + (n - 1) * SPINE_GAP;

  test('deska mieści tyle grzbietów, ile się zmieści szerokością', () => {
    expect(packShelfRows([cd, cd, cd, cd], w(2)).map((r) => r.length)).toEqual([2, 2]);
    expect(packShelfRows([cd, cd, cd], w(2) - 1).map((r) => r.length)).toEqual([1, 1, 1]);
  });

  test('cieńsze winyle: więcej na desce', () => {
    // 2 CD = 62 dp; 3 winyle = 64 dp, więc w 62 dp mieszczą się 2 winyle i reszta idzie dalej.
    expect(packShelfRows([lp, lp, lp], w(2)).map((r) => r.length)).toEqual([2, 1]);
    expect(packShelfRows([cd, lp, lp], 30 + 2 + 20 + 2 + 20).map((r) => r.length)).toEqual([3]);
  });

  test('co najmniej jeden grzbiet na desce, pusta lista bez desek', () => {
    expect(packShelfRows([cd, cd], 5).map((r) => r.length)).toEqual([1, 1]);
    expect(packShelfRows([], 300)).toEqual([]);
  });
});

test('rowIndexes: numer deski dla każdej płyty po kolei', () => {
  expect(rowIndexes([[1, 2], [3], [4, 5, 6]])).toEqual([0, 0, 1, 2, 2, 2]);
});

test('shadeColor przyciemnia i rozjaśnia kolor', () => {
  expect(shadeColor('#808080', 0)).toBe('#808080');
  expect(shadeColor('#808080', -0.5)).toBe('#404040');
  expect(shadeColor('#808080', 1)).toBe('#ffffff');
  expect(shadeColor('#102030', -1)).toBe('#000000');
});

test('wysokość deski z najwyższego grzbietu', () => {
  expect(shelfRowHeight([{ format: 'CD' }])).toBe(spineHeight('CD') + SHELF_BOARD);
  expect(shelfRowHeight([{ format: 'CD' }, { format: 'VINYL' }])).toBe(spineHeight('VINYL') + SHELF_BOARD);
});
