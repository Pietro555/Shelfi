import { pickRandom } from '../pickRandom';
import type { ShelfItem } from '@/shelf/types';

const make = (id: string, format: ShelfItem['format']): ShelfItem => ({
  id,
  title: id,
  artistCredit: 'A',
  year: null,
  coverPath: null,
  format,
  addedAt: 0,
  artistImagePath: null,
});

const cd1 = make('cd1', 'CD');
const cd2 = make('cd2', 'CD');
const vinyl = make('v1', 'VINYL');

test('pusta półka → null', () => {
  expect(pickRandom([], 'ALL')).toBeNull();
});

test('brak płyt w formacie → null', () => {
  expect(pickRandom([cd1, cd2], 'VINYL')).toBeNull();
});

test('filtr formatu zwraca tylko płyty w tym formacie', () => {
  for (const r of [0, 0.5, 0.99]) {
    expect(pickRandom([cd1, vinyl, cd2], 'VINYL', null, () => r)).toBe(vinyl);
    expect(pickRandom([cd1, vinyl, cd2], 'CD', null, () => r)?.format).toBe('CD');
  }
});

test('losowanie sterowane funkcją random', () => {
  expect(pickRandom([cd1, cd2, vinyl], 'ALL', null, () => 0)).toBe(cd1);
  expect(pickRandom([cd1, cd2, vinyl], 'ALL', null, () => 0.99)).toBe(vinyl);
});

test('nie powtarza poprzedniej płyty, gdy jest z czego wybierać', () => {
  for (const r of [0, 0.5, 0.99]) {
    expect(pickRandom([cd1, cd2], 'CD', 'cd1', () => r)).toBe(cd2);
  }
});

test('jedyna płyta w formacie wraca, nawet gdy była poprzednia', () => {
  expect(pickRandom([cd1, vinyl], 'VINYL', 'v1')).toBe(vinyl);
});
