import { albumMetaLine, artistYear } from '../albumMeta';

test('artistYear łączy artystę i rok, a bez roku zostawia samego artystę', () => {
  expect(artistYear({ artistCredit: 'Queen', year: 1975 })).toBe('Queen · 1975');
  expect(artistYear({ artistCredit: 'Queen', year: null })).toBe('Queen');
});

test('albumMetaLine dopisuje format', () => {
  expect(albumMetaLine({ artistCredit: 'Queen', year: 1975, format: 'CD' })).toBe('Queen · 1975 · CD');
  expect(albumMetaLine({ artistCredit: 'Queen', year: null, format: 'VINYL' })).toBe('Queen · Winyl');
});
