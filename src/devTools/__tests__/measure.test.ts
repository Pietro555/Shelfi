import { createTestDb } from '@/db/testing/testDb';

import { measureShelf } from '../measure';
import { addTestData } from '../testData';

test('measureShelf mierzy odczyt półki, wyszukiwanie i statystyki', () => {
  const db = createTestDb();
  addTestData(db, 20, () => null);
  let t = 0;
  const rows = measureShelf(db, () => (t += 5));
  expect(rows.map((r) => r.label)).toEqual([
    'Odczyt półki',
    'Pierwsze wyszukiwanie',
    'Kolejne wyszukiwanie',
    'Statystyki',
  ]);
  expect(rows.every((r) => r.ms === 5)).toBe(true);
  expect(rows[0].detail).toBe('płyt: 20');
});
