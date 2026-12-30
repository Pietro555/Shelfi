import { DEFAULT_FILTER, filterShelf, type ShelfFilter } from '../filterShelf';
import type { ShelfItem } from '../types';

function item(
  id: string,
  title: string,
  artistCredit: string,
  year: number | null,
  addedAt: number,
  format: ShelfItem['format'] = 'CD',
): ShelfItem {
  return { id, title, artistCredit, year, addedAt, format, coverPath: null, artistImagePath: null };
}

const items: ShelfItem[] = [
  item('abbey', 'Abbey Road', 'The Beatles', 1969, 3),
  item('zolw', 'Żółw', 'KULT', 1994, 1),
  item('help', 'Help!', 'The Beatles', 1965, 2, 'VINYL'),
  item('none', 'Bez roku', 'Anonim', null, 4),
];

const all: ShelfFilter = { query: '', format: 'ALL', genre: null, decade: null, sort: 'artist', view: 'grid', favoritesOnly: false };
const ids = (r: ShelfItem[]) => r.map((i) => i.id);

test('puste zapytanie i ALL zwracają wszystko w kolejności artysty', () => {
  expect(ids(filterShelf(items, all))).toEqual(['none', 'zolw', 'help', 'abbey']);
});

test('zapytanie bez polskich znaków i wielkości liter: „zolw” → „Żółw”, „kult” → „KULT”', () => {
  expect(ids(filterShelf(items, { ...all, query: 'zolw' }))).toEqual(['zolw']);
  expect(ids(filterShelf(items, { ...all, query: 'kult' }))).toEqual(['zolw']);
});

test('kilka słów: każde musi pasować (tytuł lub artysta)', () => {
  expect(ids(filterShelf(items, { ...all, query: 'beatles abbey' }))).toEqual(['abbey']);
});

test('filtr formatu VINYL zostawia tylko winyle', () => {
  expect(ids(filterShelf(items, { ...all, format: 'VINYL' }))).toEqual(['help']);
});

test('sort year: rosnąco, bez roku na końcu', () => {
  expect(ids(filterShelf(items, { ...all, sort: 'year' }))).toEqual(['help', 'abbey', 'zolw', 'none']);
});

test('sort added: najnowsze pierwsze', () => {
  expect(ids(filterShelf(items, { ...all, sort: 'added' }))).toEqual(['none', 'abbey', 'help', 'zolw']);
});

test('sort title', () => {
  expect(ids(filterShelf(items, { ...all, sort: 'title' }))).toEqual(['abbey', 'none', 'help', 'zolw']);
});

describe('gatunek, dekada i utwory', () => {
  const rich: ShelfItem[] = [
    {
      ...item('ok', 'OK Computer', 'Radiohead', 1997, 1),
      genres: ['Alternative Rock'],
      trackTitles: ['Airbag', 'Karma Police'],
    },
    {
      ...item('kid', 'Kid A', 'Radiohead', 2000, 2),
      genres: ['electronic'],
      trackTitles: ['Everything in Its Right Place'],
    },
    { ...item('blue', 'Kind of Blue', 'Miles Davis', 1959, 3), genres: null, trackTitles: ['So What'] },
    { ...item('demo', 'Demo', 'Nikt', null, 4) },
  ];

  test('filtr gatunku bez wielkości liter', () => {
    expect(ids(filterShelf(rich, { ...all, genre: 'alternative rock' }))).toEqual(['ok']);
  });

  test('filtr dekady i „Bez roku”', () => {
    expect(ids(filterShelf(rich, { ...all, decade: 1990 }))).toEqual(['ok']);
    expect(ids(filterShelf(rich, { ...all, decade: 'NONE' }))).toEqual(['demo']);
  });

  test('szukanie po utworze zwraca płytę z dopasowanym utworem', () => {
    const r = filterShelf(rich, { ...all, query: 'karma pol' });
    expect(ids(r)).toEqual(['ok']);
    expect(r[0].matchedTrack).toBe('Karma Police');
  });

  test('dopasowanie po tytule lub artyście nie pokazuje utworu', () => {
    const r = filterShelf(rich, { ...all, query: 'radiohead' });
    expect(ids(r)).toEqual(['ok', 'kid']);
    expect(r.every((i) => i.matchedTrack === undefined)).toBe(true);
  });

  test('słowa z artysty i utworu razem („davis so what”)', () => {
    const r = filterShelf(rich, { ...all, query: 'davis so what' });
    expect(ids(r)).toEqual(['blue']);
    expect(r[0].matchedTrack).toBe('So What');
  });

  test('literówka w utworze: płyta z dopasowanym utworem jako podobna', () => {
    const r = filterShelf(rich, { ...all, query: 'karma polise' });
    expect(ids(r)).toEqual(['ok']);
    expect(r[0].matchedTrack).toBe('Karma Police');
    expect(r[0].similar).toBe(true);
  });
});

describe('literówki na półce', () => {
  test('bez dokładnych wyników pokazuje podobne ze znacznikiem similar', () => {
    const r = filterShelf(items, { ...all, query: 'beatels' });
    expect(ids(r)).toEqual(['help', 'abbey']);
    expect(r.every((i) => i.similar === true)).toBe(true);
  });

  test('poprawne zapytanie: bez znacznika i bez dodatkowych podobnych płyt', () => {
    const r = filterShelf(items, { ...all, query: 'beatles' });
    expect(ids(r)).toEqual(['help', 'abbey']);
    expect(r.every((i) => i.similar === undefined)).toBe(true);
    expect(ids(filterShelf(items, { ...all, query: 'abbey' }))).toEqual(['abbey']);
  });

  test('krótkie słowa bez tolerancji', () => {
    expect(filterShelf(items, { ...all, query: 'ak' })).toEqual([]);
  });

  test('ostatnie słowo z literówką jako początek wyrazu („beatels abb”)', () => {
    expect(ids(filterShelf(items, { ...all, query: 'beatels abb' }))).toEqual(['abbey']);
  });

  test('filtry działają też dla podobnych', () => {
    expect(ids(filterShelf(items, { ...all, query: 'beatels', format: 'VINYL' }))).toEqual(['help']);
  });
});

test('tylko ulubione: płyty z serduszkiem', () => {
  const fav = { ...items[0], id: 'fav', favorite: true };
  const result = filterShelf([fav, ...items], { ...all, favoritesOnly: true });
  expect(result.map((r) => r.id)).toEqual(['fav']);
});

test('sortowanie „Moja kolejność” wg miejsca na półce', () => {
  const base = { year: null, coverPath: null, format: 'CD' as const, addedAt: 0, artistImagePath: null };
  const items = [
    { ...base, id: '1', title: 'A', artistCredit: 'Abba', shelfOrder: 2 },
    { ...base, id: '2', title: 'B', artistCredit: 'Beatles', shelfOrder: 1 },
  ];
  expect(filterShelf(items, { ...DEFAULT_FILTER, sort: 'manual' }).map((i) => i.id)).toEqual(['2', '1']);
});

describe('szukanie po wykonawcy utworu', () => {
  const compilation: ShelfItem = {
    id: 'va',
    title: 'Przeboje',
    artistCredit: 'Various Artists',
    year: null,
    coverPath: null,
    format: 'CD',
    addedAt: 1,
    artistImagePath: null,
    trackTitles: ['Autobiografia', 'Arahja', 'Outro'],
    trackArtists: ['Perfect', 'Kult', null],
  };
  const find = (query: string) => filterShelf([compilation], { ...DEFAULT_FILTER, query });

  test.each([
    ['kult', 'Kult – Arahja'],
    ['kult arahja', 'Kult – Arahja'],
    ['przeboje perfect', 'Perfect – Autobiografia'],
    ['outro', 'Outro'],
  ])('„%s” → %s', (query, matchedTrack) => {
    expect(find(query)).toMatchObject([{ id: 'va', matchedTrack }]);
  });

  test('literówka w wykonawcy', () => {
    expect(find('perfekt')).toMatchObject([{ matchedTrack: 'Perfect – Autobiografia', similar: true }]);
  });

  test('wykonawca jednego i tytuł innego utworu nie pasują', () => {
    expect(find('kult autobiografia')).toEqual([]);
  });
});

describe('sortowanie po formie artysty z MusicBrainz', () => {
  const beatles = { ...item('b', 'Help!', 'The Beatles', 1965, 1), artistSort: 'Beatles, The' };
  const young = { ...item('y', 'Harvest', 'Neil Young', 1972, 2), artistSort: 'Young, Neil' };
  const kult = item('k', 'Kult', 'Kult', 1987, 3);
  const manual = item('t', 'Demo', 'The Ręczni', 2020, 4);

  test('nazwisko i nazwa bez „The”; artysta bez tej formy pod pierwszą literą nazwy', () => {
    expect(ids(filterShelf([young, manual, kult, beatles], all))).toEqual(['b', 'k', 't', 'y']);
  });

  test('„Moja kolejność” i ten sam rok lub tytuł też idą tym kluczem', () => {
    const same = [young, kult, beatles].map((i) => ({ ...i, title: 'X', year: 2000 }));
    for (const sort of ['manual', 'year', 'title'] as const) {
      expect(ids(filterShelf(same, { ...all, sort }))).toEqual(['b', 'k', 'y']);
    }
  });
});
