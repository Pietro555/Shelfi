import { layoutAt, lineHeight, rowLayouts } from '../listLayout';

test('rowLayouts: pozycje wierszy od nagłówka, sumy wysokości', () => {
  expect(rowLayouts([100, 120, 100], 50)).toEqual([
    { index: 0, offset: 50, length: 100 },
    { index: 1, offset: 150, length: 120 },
    { index: 2, offset: 270, length: 100 },
  ]);
});

test('layoutAt poza listą zwraca pusty wiersz', () => {
  expect(layoutAt([], 3)).toEqual({ index: 3, offset: 0, length: 0 });
});

test('lineHeight skaluje z czcionką systemu i zaokrągla w górę', () => {
  expect(lineHeight(18, 1)).toBe(18);
  expect(lineHeight(18, 1.3)).toBe(24);
});
