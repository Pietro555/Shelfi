import { ALPHABET, alphaIndexKeys, indexLetter, letterTargets } from '../alphaIndex';

test('indexLetter: pierwsza litera bez ogonków, cyfry i znaki pod „#”', () => {
  expect(indexLetter('abba')).toBe('A');
  expect(indexLetter('Łona')).toBe('L');
  expect(indexLetter('Żółw')).toBe('Z');
  expect(indexLetter('  Ścianka')).toBe('S');
  expect(indexLetter('2Pac')).toBe('#');
  expect(indexLetter('...And You Will Know Us')).toBe('#');
  expect(indexLetter('')).toBe('#');
});

test('ALPHABET: „#” i A–Z', () => {
  expect(ALPHABET[0]).toBe('#');
  expect(ALPHABET).toHaveLength(27);
  expect(ALPHABET[26]).toBe('Z');
});

test('letterTargets: pierwsza pozycja każdej litery', () => {
  const targets = letterTargets(['2Pac', 'Abba', 'Ace', 'Łona', 'Lao Che']);
  expect(targets.get('#')).toBe(0);
  expect(targets.get('A')).toBe(1);
  expect(targets.get('L')).toBe(3);
  expect(targets.has('B')).toBe(false);
});

test('letterTargets z kolumnami podaje numer wiersza', () => {
  const targets = letterTargets(['Abba', 'Ace', 'Air', 'Blur', 'Cream'], 2);
  expect(targets.get('A')).toBe(0);
  expect(targets.get('B')).toBe(1);
  expect(targets.get('C')).toBe(2);
});

describe('alphaIndexKeys', () => {
  const a = { title: 'Zebra', artistCredit: 'Abba' };
  const b = { title: 'Alfa', artistCredit: 'Blur' };
  const groups = [{ sortKey: 'Abba' }, { sortKey: 'Blur' }];

  test('siatka: artysta albo tytuł zależnie od sortowania', () => {
    expect(alphaIndexKeys('grid', 'artist', [a, b], groups)).toEqual(['Abba', 'Blur']);
    expect(alphaIndexKeys('grid', 'title', [b, a], groups)).toEqual(['Alfa', 'Zebra']);
  });

  test('widok Artyści: nazwy grup, tylko przy sortowaniu po artyście', () => {
    expect(alphaIndexKeys('artists', 'artist', [a, b], groups)).toEqual(['Abba', 'Blur']);
    expect(alphaIndexKeys('artists', 'title', [a, b], groups)).toBeNull();
  });

  test('artysta z formą sortowania: litera nazwiska, nie imienia', () => {
    const young = { title: 'Harvest', artistCredit: 'Neil Young', artistSort: 'Young, Neil' };
    expect(alphaIndexKeys('grid', 'artist', [a, young], groups)).toEqual(['Abba', 'Young, Neil']);
  });

  test('sortowanie po roku i dacie dodania: bez indeksu', () => {
    expect(alphaIndexKeys('grid', 'year', [a, b], groups)).toBeNull();
    expect(alphaIndexKeys('grid', 'added', [a, b], groups)).toBeNull();
  });
});

test('letterTargets z numerami desek (grzbiety o różnej szerokości)', () => {
  expect(letterTargets(['Abba', 'Adele', 'Beatles', 'Cher'], [0, 0, 1, 1])).toEqual(
    new Map([
      ['A', 0],
      ['B', 1],
      ['C', 1],
    ]),
  );
});
