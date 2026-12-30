import { BackupFormatError, parseBackup } from '../parseBackup';
import type { Backup } from '../types';

const valid: Backup = {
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

test('wersja 6 → nowsza wersja', () => {
  expect(() => parseBackup(JSON.stringify({ ...valid, version: 8 }))).toThrow(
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

describe('kopia v2 (kolor i zdjęcie płyty)', () => {
  const v2 = (album: object) => JSON.stringify({ ...valid, version: 2, albums: [{ ...valid.albums[0], ...album }] });

  test('przyjmuje kolor i zdjęcie płyty', () => {
    const parsed = parseBackup(v2({ format: 'VINYL', discColor: 'red', disc: { mime: 'image/jpeg', base64: 'D' } }));
    expect(parsed.albums[0]).toMatchObject({ discColor: 'red', disc: { base64: 'D' } });
  });

  test('nieznany kolor → null (płyta czarna), a nie błąd', () => {
    expect(parseBackup(v2({ discColor: 'tęczowy' })).albums[0].discColor).toBeNull();
  });

  test('zepsute zdjęcie płyty → uszkodzony plik', () => {
    expect(() => parseBackup(v2({ disc: 'x' }))).toThrow('Uszkodzony plik kopii (płyta nr 1).');
  });
});

describe('kopia v3 (gatunki i linki)', () => {
  const v3 = (album: object) => JSON.stringify({ ...valid, version: 3, albums: [{ ...valid.albums[0], ...album }] });

  test('przyjmuje gatunki i linki', () => {
    const parsed = parseBackup(v3({ genres: ['rock'], spotifyUrl: 'https://open.spotify.com/album/x', youtubeUrl: null }));
    expect(parsed.albums[0]).toMatchObject({ genres: ['rock'], spotifyUrl: 'https://open.spotify.com/album/x' });
  });

  test.each([{ genres: 'rock' }, { genres: [1] }, { spotifyUrl: 5 }, { youtubeUrl: 'javascript:alert(1)' }])(
    'zepsute pole %p → uszkodzony plik',
    (album) => {
      expect(() => parseBackup(v3(album))).toThrow('Uszkodzony plik kopii (płyta nr 1).');
    },
  );
});

describe('kopia v4 (format Inne, obroty, strony)', () => {
  const v4 = (album: object) => JSON.stringify({ ...valid, version: 4, albums: [{ ...valid.albums[0], ...album }] });

  test('przyjmuje format Inne, obroty i strony utworów', () => {
    const parsed = parseBackup(
      v4({ format: 'VINYL', speed: 45, speedGuessed: true, tracks: [{ position: 1, side: 'A', title: 'A1' }] }),
    );
    expect(parsed.albums[0]).toMatchObject({ format: 'VINYL', speed: 45, speedGuessed: true });
    expect(parsed.albums[0].tracks[0].side).toBe('A');
    expect(parseBackup(v4({ format: 'OTHER' })).albums[0].format).toBe('OTHER');
  });

  test('nieznane obroty → null, a nie błąd', () => {
    expect(parseBackup(v4({ format: 'VINYL', speed: 16 })).albums[0].speed).toBeNull();
  });

  test.each([
    { format: 'KASETA' },
    { speedGuessed: 'tak' },
    { tracks: [{ position: 1, side: 5, title: 'x' }] },
    { tracks: [{ position: 1, side: 'AB', title: 'x' }] },
  ])('zepsute pole %p → uszkodzony plik', (album) => {
    expect(() => parseBackup(v4(album))).toThrow('Uszkodzony plik kopii (płyta nr 1).');
  });
});

describe('kopia v5 (ulubione, numer katalogowy, kraj)', () => {
  const v5 = (album: object) => JSON.stringify({ ...valid, version: 5, albums: [{ ...valid.albums[0], ...album }] });

  test('przyjmuje ulubione, numer i kraj', () => {
    expect(parseBackup(v5({ favorite: true, catalogNumber: 'A1', country: 'PL' })).albums[0]).toMatchObject({
      favorite: true,
      catalogNumber: 'A1',
      country: 'PL',
    });
  });

  test.each([{ favorite: 'tak' }, { catalogNumber: 5 }, { country: ['PL'] }])('zepsute pole %p → uszkodzony plik', (album) => {
    expect(() => parseBackup(v5(album))).toThrow('Uszkodzony plik kopii (płyta nr 1).');
  });
});

describe('kopia v6 (miejsce na półce, kolor grzbietu)', () => {
  const v6 = (album: object) => JSON.stringify({ ...valid, version: 6, albums: [{ ...valid.albums[0], ...album }] });

  test('przyjmuje miejsce i kolor', () => {
    expect(parseBackup(v6({ shelfOrder: 4, spineColor: '#a1b2c3' })).albums[0]).toMatchObject({
      shelfOrder: 4,
      spineColor: '#a1b2c3',
    });
  });

  test('nieznany kolor nie psuje importu – zostanie policzony od nowa', () => {
    expect(parseBackup(v6({ spineColor: 'czerwony' })).albums[0].spineColor).toBeNull();
  });

  test.each([{ shelfOrder: 'pierwsza' }, { shelfOrder: 1.5 }])('zepsute pole %p → uszkodzony plik', (album) => {
    expect(() => parseBackup(v6(album))).toThrow('Uszkodzony plik kopii (płyta nr 1).');
  });
});

test('wersja 7: wykonawca utworu musi być tekstem', () => {
  const v7 = (artistCredit: unknown) =>
    JSON.stringify({
      ...valid,
      version: 7,
      albums: [{ ...valid.albums[0], tracks: [{ position: 1, title: 'T', artistCredit }] }],
    });
  expect(parseBackup(v7('Kult')).albums[0].tracks[0].artistCredit).toBe('Kult');
  expect(() => parseBackup(v7(5))).toThrow('Uszkodzony plik kopii');
});
