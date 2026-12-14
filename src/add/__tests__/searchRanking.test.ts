import type { ReleaseCandidate } from '@/musicbrainz/types';

import { candidateKind, filterByKind, kindsOf, needsFuzzyRetry, rankCandidates } from '../searchRanking';

function c(
  title: string,
  artistCredit: string,
  formats: string[] = ['CD'],
  mbid = `${title}|${artistCredit}`,
): ReleaseCandidate {
  return {
    mbid,
    releaseGroupMbid: null,
    title,
    artistCredit,
    year: null,
    country: null,
    label: null,
    barcode: null,
    formats,
    trackCount: 10,
    thumbnailUrl: '',
  };
}

const titles = (list: ReleaseCandidate[]) => list.map((x) => `${x.title} – ${x.artistCredit}`);

describe('rankCandidates', () => {
  test('więcej pasujących słów wyżej, niezależnie od kolejności alfabetycznej z MusicBrainz', () => {
    const results = [
      c('A Play', 'Aaron'),
      c('Play', 'Brandy'),
      c('Play', 'Ed Sheeran'),
      c('Play (Deluxe)', 'Ed Sheeran'),
      c('Divide', 'Ed Sheeran'),
    ];
    expect(titles(rankCandidates('ed sheeran play', results))).toEqual([
      'Play – Ed Sheeran',
      'Play (Deluxe) – Ed Sheeran',
      'Divide – Ed Sheeran',
      'Play – Brandy',
      'A Play – Aaron',
    ]);
  });

  test('dokładny tytuł przed tytułem, który tylko zawiera słowa', () => {
    const results = [c('The Wall Live', 'Pink Floyd'), c('Another Wall', 'X'), c('The Wall', 'Pink Floyd')];
    expect(titles(rankCandidates('the wall', results))[0]).toBe('The Wall – Pink Floyd');
  });

  test('bez znaczenia wielkość liter i polskie znaki', () => {
    const results = [c('Inna', 'Ktoś'), c('Źródło', 'Łąki Łan')];
    expect(titles(rankCandidates('laki lan zrodlo', results))[0]).toBe('Źródło – Łąki Łan');
  });

  test('ostatnie słowo może być początkiem wyrazu (pisanie w toku)', () => {
    const results = [c('Divide', 'Ed Sheeran'), c('Multiply', 'Ed Sheeran')];
    expect(titles(rankCandidates('sheeran mult', results))[0]).toBe('Multiply – Ed Sheeran');
  });

  test('przy równej trafności nośnik fizyczny przed cyfrowym, potem kolejność z MusicBrainz', () => {
    const results = [
      c('Play', 'Ed Sheeran', ['Digital Media'], 'd'),
      c('Play', 'Ed Sheeran', ['12" Vinyl'], 'v'),
      c('Play', 'Ed Sheeran', ['CD'], 'cd'),
    ];
    expect(rankCandidates('play', results).map((x) => x.mbid)).toEqual(['v', 'cd', 'd']);
  });

  test('puste zapytanie nie zmienia kolejności', () => {
    const results = [c('B', 'x'), c('A', 'y')];
    expect(rankCandidates('  ', results)).toEqual(results);
  });
});

test('zapytanie o artystę: jego płyty przed płytami innych z jego nazwą w tytule', () => {
  const results = [
    c('Maximum Linkin Park', 'Linkin Park', ['CD'], 'max'),
    c('Linkin Park Medley', 'Kaleidoscope Orchestra', ['Digital Media'], 'medley'),
    c('Star Profile: Linkin Park', 'Linkin Park', ['Digital Media'], 'star'),
    c('Hybrid Theory', 'Linkin Park', ['CD'], 'ht'),
    c('Meteora', 'Linkin Park', ['12" Vinyl'], 'met'),
  ];
  expect(rankCandidates('Linkin park', results).map((x) => x.mbid)).toEqual(['max', 'ht', 'met', 'star', 'medley']);
});

describe('candidateKind i filterByKind', () => {
  test('rozpoznaje CD, winyl i inne nośniki', () => {
    expect(candidateKind(c('t', 'a', ['CD']))).toBe('CD');
    expect(candidateKind(c('t', 'a', ['Enhanced CD', 'DVD-Video']))).toBe('CD');
    expect(candidateKind(c('t', 'a', ['Hybrid SACD']))).toBe('CD');
    expect(candidateKind(c('t', 'a', ['12" Vinyl', '12" Vinyl']))).toBe('VINYL');
    expect(candidateKind(c('t', 'a', ['CD', '12" Vinyl']))).toBe('VINYL');
    expect(candidateKind(c('t', 'a', ['Digital Media']))).toBe('OTHER');
    expect(candidateKind(c('t', 'a', ['Cassette']))).toBe('OTHER');
    expect(candidateKind(c('t', 'a', []))).toBe('OTHER');
  });

  test('filtruje wyniki według nośnika', () => {
    const results = [c('a', 'x', ['CD']), c('b', 'x', ['Vinyl']), c('c', 'x', ['Digital Media'])];
    expect(filterByKind(results, 'ALL')).toHaveLength(3);
    expect(filterByKind(results, 'CD').map((x) => x.title)).toEqual(['a']);
    expect(filterByKind(results, 'VINYL').map((x) => x.title)).toEqual(['b']);
    expect(filterByKind(results, 'CD_VINYL').map((x) => x.title)).toEqual(['a', 'b']);
  });

  test('kindsOf: nośniki dla wybranej opcji filtra', () => {
    expect(kindsOf('ALL')).toEqual(['CD', 'VINYL', 'OTHER']);
    expect(kindsOf('CD_VINYL')).toEqual(['CD', 'VINYL']);
    expect(kindsOf('CD')).toEqual(['CD']);
    expect(kindsOf('VINYL')).toEqual(['VINYL']);
    expect(kindsOf('OTHER')).toEqual(['OTHER']);
  });
});

test('candidateKind: „CDr”/„VCD”-podobne nazwy nie są brane za CD, a filtr Inne działa', () => {
  expect(candidateKind(c('t', 'a', ['VCD']))).toBe('OTHER');
  expect(candidateKind(c('t', 'a', ['CD-R']))).toBe('CD');
  const list = [c('a', 'x', ['CD']), c('b', 'x', ['Cassette'])];
  expect(filterByKind(list, 'OTHER').map((r) => r.title)).toEqual(['b']);
});

describe('literówki', () => {
  test('rankCandidates: wynik z literówką w zapytaniu trafia na górę', () => {
    const results = [c('Master of Reality', 'Black Sabbath'), c('Load', 'Metallica'), c('Master of Puppets', 'Metallica')];
    expect(titles(rankCandidates('metalica master of pupets', results))[0]).toBe('Master of Puppets – Metallica');
  });

  test('rankCandidates: dokładne trafienie nad rozmytym', () => {
    expect(rankCandidates('kult', [c('Kilt', 'X'), c('Spokojnie', 'Kult')])[0].title).toBe('Spokojnie');
  });

  test('needsFuzzyRetry: brak wyników albo żaden nie ma wszystkich słów', () => {
    const puppets = [c('Master of Puppets', 'Metallica')];
    expect(needsFuzzyRetry('metalica', [])).toBe(true);
    expect(needsFuzzyRetry('metallica puppets', puppets)).toBe(false);
    expect(needsFuzzyRetry('metallica pupp', puppets)).toBe(false);
    expect(needsFuzzyRetry('metalica pupets', puppets)).toBe(true);
  });

  test('needsFuzzyRetry: same krótkie słowa nie dają drugiego zapytania', () => {
    expect(needsFuzzyRetry('u2', [])).toBe(false);
    expect(needsFuzzyRetry('abc u2', [])).toBe(false);
  });
});

test('needsFuzzyRetry: rok w zapytaniu nie wywołuje drugiego zapytania', () => {
  expect(needsFuzzyRetry('1986', [])).toBe(false);
});
