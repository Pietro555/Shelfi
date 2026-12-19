import { createTestDb } from '@/db/testing/testDb';
import { addTestData } from '@/devTools/testData';
import { listShelf } from '@/shelf/repository';

import { genreStats, monthlyGrowth, topLabels } from '../collectionStats';
import { loadCollectionStats } from '../loadStats';
import { computeStats, countArtists, topArtists } from '../stats';

test('loadCollectionStats daje to samo co osobne funkcje, bez wczytywania półki z utworami', () => {
  const db = createTestDb();
  addTestData(db, 60, () => null);
  const now = Date.now();

  expect(loadCollectionStats(db, now)).toEqual({
    stats: computeStats(listShelf(db)),
    artists: countArtists(db),
    top: topArtists(db),
    genres: genreStats(db),
    labels: topLabels(db),
    months: monthlyGrowth(db, now),
  });
});
