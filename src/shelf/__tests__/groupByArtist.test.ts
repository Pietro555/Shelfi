import { groupByArtist } from '../groupByArtist';
import type { ShelfItem } from '../types';

const item = (id: string, artistCredit: string): ShelfItem => ({
  id,
  title: id,
  artistCredit,
  year: null,
  coverPath: null,
  format: 'CD',
  addedAt: 0,
  artistImagePath: null,
});

test('płyty tego samego artysty w jednej grupie, kolejność zachowana', () => {
  const groups = groupByArtist([item('a', 'LP'), item('b', 'Bon Jovi'), item('c', 'LP')]);
  expect(groups.map((g) => [g.artist, g.items.map((i) => i.id)])).toEqual([
    ['LP', ['a', 'c']],
    ['Bon Jovi', ['b']],
  ]);
});

test('„KULT” i „Kult” to jeden artysta', () => {
  expect(groupByArtist([item('a', 'KULT'), item('b', 'Kult')])).toHaveLength(1);
});

test('pusta lista → []', () => {
  expect(groupByArtist([])).toEqual([]);
});

describe('płyty wspólne', () => {
  const queen = { name: 'Queen', sortName: 'Queen', imagePath: 'file:///q.jpg' };
  const bowie = { name: 'David Bowie', sortName: 'Bowie, David', imagePath: 'file:///b.jpg' };
  const low = { ...item('low', 'David Bowie'), artists: [bowie] };
  const shared = { ...item('up', 'Queen & David Bowie'), artists: [queen, bowie] };
  const jazz = { ...item('jazz', 'Queen'), artists: [queen] };
  const summary = (groups: ReturnType<typeof groupByArtist>) => groups.map((g) => [g.artist, g.items.map((i) => i.id)]);

  test('płyta jest w grupie każdego artysty, grupy z własnym zdjęciem i kluczem sortowania', () => {
    const groups = groupByArtist([low, jazz, shared]);
    expect(summary(groups)).toEqual([
      ['David Bowie', ['low', 'up']],
      ['Queen', ['jazz', 'up']],
    ]);
    expect(groups.map((g) => [g.imagePath, g.sortKey])).toEqual([
      ['file:///b.jpg', 'Bowie, David'],
      ['file:///q.jpg', 'Queen'],
    ]);
  });

  test('przy sortowaniu po artyście grupy idą po kluczu, także gdy artysta ma tylko płytę wspólną', () => {
    const abba = { ...item('abba', 'ABBA'), artists: [{ name: 'ABBA', imagePath: null }] };
    const kult = { ...item('kult', 'Kult'), artists: [{ name: 'Kult', imagePath: null }] };
    expect(groupByArtist([abba, kult, shared], 'artist').map((g) => g.artist)).toEqual([
      'ABBA',
      'David Bowie',
      'Kult',
      'Queen',
    ]);
  });

  test('przy sortowaniu po artyście płyty w grupie idą po roku, także wspólne', () => {
    const heroes = { ...low, id: 'heroes', year: 1977 };
    const dance = { ...low, id: 'dance', year: 1983 };
    const groups = groupByArtist([heroes, dance, { ...shared, year: 1981 }], 'artist');
    expect(summary(groups)[0]).toEqual(['David Bowie', ['heroes', 'up', 'dance']]);
  });

  test('przy innym sortowaniu grupy zostają w kolejności płyt', () => {
    expect(groupByArtist([shared, low], 'year').map((g) => g.artist)).toEqual(['Queen', 'David Bowie']);
  });

  test('klucz sortowania z MusicBrainz, nawet gdy pierwsza płyta ma ręcznego artystę o tej nazwie', () => {
    const manual = { ...item('m', 'David Bowie'), artists: [{ name: 'David Bowie', imagePath: null }] };
    expect(groupByArtist([manual, low], 'artist')[0].sortKey).toBe('Bowie, David');
  });

  test('artysta wymieniony dwa razy na płycie ma ją raz', () => {
    expect(summary(groupByArtist([{ ...shared, artists: [queen, queen] }]))).toEqual([['Queen', ['up']]]);
  });
});
