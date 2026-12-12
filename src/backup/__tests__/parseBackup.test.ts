import { BackupFormatError, parseBackup } from '../parseBackup';
import type { BackupV1 } from '../types';

const valid: BackupV1 = {
  app: 'shelfi',
  version: 1,
  exportedAt: '2026-12-12T10:00:00.000Z',
  albums: [
    {
      id: 'a1',
      mbid: null,
      releaseGroupMbid: null,
      source: 'MANUAL',
      title: 'Demo',
      year: null,
      label: null,
      barcode: null,
      format: 'CD',
      addedAt: 1,
      notes: null,
      cover: null,
      artists: [{ artist: { name: 'X', image: null }, joinPhrase: null }],
      tracks: [],
    },
  ],
};

test('poprawny eksport przechodzi', () => {
  expect(parseBackup(JSON.stringify(valid))).toEqual(valid);
});

test.each([
  'nie-JSON',
  '{}',
  JSON.stringify({ app: 'inna', version: 1, albums: [] }),
  JSON.stringify({ app: 'shelfi', version: 1 }),
])('nie-kopia Shelfi (%s) → „To nie jest plik kopii Shelfi.”', (text) => {
  expect(() => parseBackup(text)).toThrow(new BackupFormatError('To nie jest plik kopii Shelfi.'));
});

test('wersja 2 → nowsza wersja', () => {
  expect(() => parseBackup(JSON.stringify({ ...valid, version: 2 }))).toThrow(
    'Ta kopia pochodzi z nowszej wersji Shelfi.',
  );
});

test('album bez tytułu → BackupFormatError', () => {
  const broken = { ...valid, albums: [{ ...valid.albums[0], title: undefined }] };
  expect(() => parseBackup(JSON.stringify(broken))).toThrow(BackupFormatError);
});

const withAlbum = (over: Record<string, unknown>) =>
  JSON.stringify({ ...valid, albums: [{ ...valid.albums[0], ...over }] });

test.each([
  ['utwór bez tytułu', { tracks: [{ discNo: 1, position: 1, lengthMs: null }] }],
  ['utwór z pozycją jako tekst', { tracks: [{ discNo: 1, position: '1', title: 'A', lengthMs: null }] }],
  ['nieznany format', { format: 'KASETA' }],
  ['addedAt nie jest liczbą', { addedAt: 'wczoraj' }],
  ['okładka bez base64', { cover: { mime: 'image/jpeg' } }],
])('%s → BackupFormatError z numerem płyty', (_name, over) => {
  expect(() => parseBackup(withAlbum(over))).toThrow('Uszkodzony plik kopii (płyta nr 1).');
});

test.each([0, 1.5, '1'])('wersja %p → to nie jest plik kopii', (version) => {
  expect(() => parseBackup(JSON.stringify({ ...valid, version }))).toThrow('To nie jest plik kopii Shelfi.');
});
