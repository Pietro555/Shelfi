import { editDistance, fuzzyWordMatch, typoBudget } from '../fuzzy';

test('typoBudget: krótkie słowa bez tolerancji, 4–7 znaków 1 błąd, od 8 znaków 2', () => {
  expect(typoBudget('abc')).toBe(0);
  expect(typoBudget('kult')).toBe(1);
  expect(typoBudget('pupets')).toBe(1);
  expect(typoBudget('nevermind')).toBe(2);
});

test('editDistance liczy wstawienia, usunięcia, zamiany i przestawienia', () => {
  expect(editDistance('metalica', 'metallica', 2)).toBe(1);
  expect(editDistance('pupets', 'puppets', 1)).toBe(1);
  expect(editDistance('nirvnaa', 'nirvana', 2)).toBe(1);
  expect(editDistance('kult', 'kult', 1)).toBe(0);
});

test('editDistance zwraca max + 1, gdy odległość większa niż max', () => {
  expect(editDistance('abc', 'xyz', 1)).toBe(2);
  expect(editDistance('a', 'abcdef', 2)).toBe(3);
});

test('fuzzyWordMatch z progiem wg długości słowa zapytania', () => {
  expect(fuzzyWordMatch('metalica', 'metallica')).toBe(true);
  expect(fuzzyWordMatch('beatels', 'beatles')).toBe(true);
  expect(fuzzyWordMatch('ok', 'ak')).toBe(false);
  expect(fuzzyWordMatch('kult', 'kilo')).toBe(false);
});

test('liczby (rok, numer części) bez tolerancji', () => {
  expect(typoBudget('1986')).toBe(0);
  expect(typoBudget('2cd')).toBe(0);
});
