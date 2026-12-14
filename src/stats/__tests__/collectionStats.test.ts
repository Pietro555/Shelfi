import { createTestDb } from '@/db/testing/testDb';
import { addAlbum } from '@/shelf/repository';
import type { NewAlbum } from '@/shelf/types';

import { genreStats, monthLabel, monthlyGrowth, topLabels } from '../collectionStats';

const album = (title: string, extra: Partial<NewAlbum> = {}): NewAlbum => ({
  source: 'MANUAL',
  title,
  artists: [{ artist: { name: 'X' } }],
  tracks: [],
  ...extra,
});

/** Czas lokalny (miesiące liczone w strefie telefonu). */
const at = (y: number, m: number, d = 15) => new Date(y, m, d, 12).getTime();

describe('genreStats', () => {
  test('liczy gatunki płyt (płyta z kilkoma – każdemu), łączy wielkość liter, malejąco i remis alfabetycznie', () => {
    const db = createTestDb();
    addAlbum(db, album('A', { genres: ['rock', 'pop'] }));
    addAlbum(db, album('B', { genres: ['Rock'] }));
    addAlbum(db, album('C', { genres: ['jazz'] }));
    addAlbum(db, album('D', { genres: [] }));
    addAlbum(db, album('E', { genres: null }));
    expect(genreStats(db)).toEqual({
      top: [
        { name: 'rock', count: 2 },
        { name: 'jazz', count: 1 },
        { name: 'pop', count: 1 },
      ],
      noGenre: 2,
    });
  });

  test('limit', () => {
    const db = createTestDb();
    addAlbum(db, album('A', { genres: ['a', 'b', 'c'] }));
    expect(genreStats(db, 2).top).toHaveLength(2);
  });

  test('uszkodzony JSON = bez gatunku', () => {
    const db = createTestDb();
    const id = addAlbum(db, album('A', { genres: ['rock'] }));
    db.$client.prepare('UPDATE albums SET genres = ? WHERE id = ?').run('{zle', id);
    expect(genreStats(db)).toEqual({ top: [], noGenre: 1 });
  });
});

describe('topLabels', () => {
  test('najczęstsze wytwórnie bez pustych, łączy pisownię, malejąco i remis alfabetycznie (pl)', () => {
    const db = createTestDb();
    addAlbum(db, album('A', { label: 'EMI' }));
    addAlbum(db, album('B', { label: 'emi ' }));
    addAlbum(db, album('C', { label: 'Łódź Records' }));
    addAlbum(db, album('D', { label: 'Atlantic' }));
    addAlbum(db, album('E', { label: '  ' }));
    addAlbum(db, album('F', { label: null }));
    expect(topLabels(db)).toEqual([
      { name: 'EMI', count: 2 },
      { name: 'Atlantic', count: 1 },
      { name: 'Łódź Records', count: 1 },
    ]);
    expect(topLabels(db, 1)).toEqual([{ name: 'EMI', count: 2 }]);
  });
});

describe('monthlyGrowth', () => {
  test('ostatnie 12 miesięcy od najstarszego, z zerami, przez granicę roku', () => {
    const db = createTestDb();
    addAlbum(db, album('stara'), at(2025, 0));
    addAlbum(db, album('A'), at(2026, 0, 1));
    addAlbum(db, album('B'), at(2026, 0, 31));
    addAlbum(db, album('C'), at(2026, 2));
    const months = monthlyGrowth(db, at(2026, 2, 20));
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ year: 2025, month: 3, count: 0 });
    expect(months[9]).toEqual({ year: 2026, month: 0, count: 2 });
    expect(months[10]).toEqual({ year: 2026, month: 1, count: 0 });
    expect(months[11]).toEqual({ year: 2026, month: 2, count: 1 });
  });

  test('liczba miesięcy', () => {
    expect(monthlyGrowth(createTestDb(), at(2026, 5), 3).map((m) => m.month)).toEqual([3, 4, 5]);
  });
});

test('monthLabel', () => {
  expect(monthLabel(0)).toBe('sty');
  expect(monthLabel(5)).toBe('cze');
  expect(monthLabel(11)).toBe('gru');
});
