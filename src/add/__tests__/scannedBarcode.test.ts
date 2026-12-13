import type { NewAlbum } from '@/shelf/types';

import { withScannedBarcode } from '../scannedBarcode';

const album = (barcode: string | null): NewAlbum => ({
  source: 'MUSICBRAINZ',
  title: 'Play',
  barcode,
  artists: [],
  tracks: [],
});

test('wydanie bez kodu dostaje zeskanowany kod', () => {
  expect(withScannedBarcode(album(null), '5021732758316').barcode).toBe('5021732758316');
});

test('własny kod wydania zostaje', () => {
  expect(withScannedBarcode(album('5021732758217'), '5021732758316').barcode).toBe('5021732758217');
});

test('bez zeskanowanego kodu album bez zmian', () => {
  const a = album(null);
  expect(withScannedBarcode(a, undefined)).toBe(a);
});
