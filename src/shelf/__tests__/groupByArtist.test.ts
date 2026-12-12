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
