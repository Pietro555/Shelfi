import { formatTracks, parseTracks } from '../parseTracks';

test('parseTracks pomija puste linie i numeruje', () => {
  expect(parseTracks('Intro\n\n  Druga  \n')).toEqual([
    { position: 1, title: 'Intro', lengthMs: null },
    { position: 2, title: 'Druga', lengthMs: null },
  ]);
});

test('parseTracks czyta czas m:ss z końca linii', () => {
  expect(parseTracks('Intro 3:05\nOutro 12:00\nBez czasu 3:5')).toEqual([
    { position: 1, title: 'Intro', lengthMs: 185000 },
    { position: 2, title: 'Outro', lengthMs: 720000 },
    { position: 3, title: 'Bez czasu 3:5', lengthMs: null },
  ]);
});

test('parseTracks: linie „Strona A/B” ustawiają stronę kolejnych utworów (numeracja ciągła)', () => {
  expect(parseTracks('Strona A\nJeden 3:00\nDwa\nstrona b\nTrzy')).toEqual([
    { position: 1, side: 'A', title: 'Jeden', lengthMs: 180000 },
    { position: 2, side: 'A', title: 'Dwa', lengthMs: null },
    { position: 3, side: 'B', title: 'Trzy', lengthMs: null },
  ]);
});

test('parseTracks: „Płyta 2” zaczyna kolejną płytę od pozycji 1', () => {
  expect(parseTracks('Płyta 1\nJeden\nPłyta 2\nDwa\nTrzy')).toEqual([
    { discNo: 1, position: 1, title: 'Jeden', lengthMs: null },
    { discNo: 2, position: 1, title: 'Dwa', lengthMs: null },
    { discNo: 2, position: 2, title: 'Trzy', lengthMs: null },
  ]);
});

test('parseTracks: utwór o tytule zaczynającym się od „Strona” to nie nagłówek', () => {
  expect(parseTracks('Strona miasta')).toEqual([{ position: 1, title: 'Strona miasta', lengthMs: null }]);
});

test('formatTracks: nagłówki stron i płyt; parseTracks odtwarza te same utwory', () => {
  const tracks = [
    { discNo: 1, side: 'A', position: 1, title: 'Jeden', lengthMs: 180000 },
    { discNo: 1, side: 'B', position: 2, title: 'Dwa', lengthMs: null },
    { discNo: 2, side: 'C', position: 1, title: 'Trzy', lengthMs: null },
  ];
  const text = formatTracks(tracks);
  expect(text).toBe('Płyta 1\nStrona A\nJeden 3:00\nStrona B\nDwa\nPłyta 2\nStrona C\nTrzy');
  expect(parseTracks(text)).toEqual(tracks);
});

test('formatTracks: jedna płyta bez stron – bez nagłówków (jak dotąd)', () => {
  expect(formatTracks([{ discNo: 1, side: null, position: 1, title: 'Jeden', lengthMs: null }])).toBe('Jeden');
});

describe('wykonawca utworu („Artysta | Tytuł”)', () => {
  test('odczyt z czasem; linia bez kreski nie ma wykonawcy', () => {
    expect(parseTracks('Kult | Arahja 3:45\nIntro – part 1')).toEqual([
      { position: 1, artistCredit: 'Kult', title: 'Arahja', lengthMs: 225000 },
      { position: 2, title: 'Intro – part 1', lengthMs: null },
    ]);
  });

  test('zapis i ponowny odczyt dają to samo, także gdy tytuł ma kreskę', () => {
    const tracks = [
      { position: 1, artistCredit: 'Kult', title: 'Arahja', lengthMs: 225000 },
      { position: 2, title: 'A | B', lengthMs: null },
      { position: 3, artistCredit: 'X', title: 'A | B', lengthMs: null },
    ];
    expect(formatTracks(tracks)).toBe('Kult | Arahja 3:45\n| A | B\nX | A | B');
    expect(parseTracks(formatTracks(tracks))).toEqual(tracks);
  });
});
