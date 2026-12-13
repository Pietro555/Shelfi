import { spinDelays, spinFrames } from '../spin';
import type { ShelfItem } from '@/shelf/types';

const make = (id: string): ShelfItem => ({
  id,
  title: id,
  artistCredit: 'A',
  year: null,
  coverPath: null,
  format: 'CD',
  addedAt: 0,
  artistImagePath: null,
});
const a = make('a');
const b = make('b');
const c = make('c');

test('spinFrames kończy się wylosowaną płytą i ma żądaną liczbę klatek', () => {
  const frames = spinFrames([a, b, c], c, 10);
  expect(frames).toHaveLength(10);
  expect(frames[9]).toBe(c);
});

test('spinFrames: sąsiednie klatki różne, gdy jest więcej niż jedna płyta', () => {
  for (const r of [0, 0.5, 0.99]) {
    const frames = spinFrames([a, b], a, 8, () => r);
    frames.slice(1).forEach((f, i) => expect(f).not.toBe(frames[i]));
  }
});

test('spinFrames z jedną płytą to sama ta płyta', () => {
  expect(spinFrames([a], a, 3)).toEqual([a, a, a]);
});

test('spinDelays zwalnia: rosnące odstępy od 50 do 280 ms', () => {
  const d = spinDelays(14);
  expect(d).toHaveLength(14);
  expect(d[0]).toBe(50);
  expect(d[13]).toBe(280);
  d.slice(1).forEach((x, i) => expect(x).toBeGreaterThanOrEqual(d[i]));
});
