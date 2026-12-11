import { normalizeBarcode } from '../normalize';

test('EAN-13 z wiodącym 0 daje też wariant UPC-A', () => {
  expect(normalizeBarcode('0724384260927')).toEqual(['0724384260927', '724384260927']);
});

test('UPC-A daje też wariant EAN-13', () => {
  expect(normalizeBarcode('724384260927')).toEqual(['724384260927', '0724384260927']);
});

test('EAN-13 bez wiodącego 0 daje jeden kandydat', () => {
  expect(normalizeBarcode('5099750442227')).toEqual(['5099750442227']);
});

test('usuwa spacje i myślniki', () => {
  expect(normalizeBarcode(' 5 099750-442227 ')).toEqual(['5099750442227']);
});

test('zła cyfra kontrolna → null', () => {
  expect(normalizeBarcode('5099750442228')).toBeNull();
});

test('litery, pusty napis i zła długość → null', () => {
  expect(normalizeBarcode('50997504422AB')).toBeNull();
  expect(normalizeBarcode('')).toBeNull();
  expect(normalizeBarcode('12345')).toBeNull();
});
