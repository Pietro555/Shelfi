import { createTestDb } from '@/db/testing/testDb';

import { listShelf } from '../repository';
import { seedSampleData } from '../sampleData';

test('seedSampleData dodaje 3 albumy, a drugie wywołanie 0', () => {
  const db = createTestDb();
  expect(seedSampleData(db)).toBe(3);
  expect(seedSampleData(db)).toBe(0);
  expect(listShelf(db)).toHaveLength(3);
});
