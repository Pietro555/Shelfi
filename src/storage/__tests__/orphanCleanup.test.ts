import { createTestDb } from '@/db/testing/testDb';
import { addAlbum } from '@/shelf/repository';

import { ORPHAN_CLEANUP_INTERVAL_MS, runOrphanCleanup } from '../orphanCleanup';
import { ORPHAN_MIN_AGE_MS } from '../storageReport';

const DAY = 24 * 60 * 60_000;
const NOW = 100 * DAY;

function memoryStore(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItemSync: (k: string) => data[k] ?? null,
    setItemSync: (k: string, v: string) => {
      data[k] = v;
    },
  };
}

function setup() {
  const db = createTestDb();
  addAlbum(db, {
    source: 'MUSICBRAINZ',
    mbid: 'r1',
    title: 'MB',
    coverPath: 'file:///covers/cover-1.jpg',
    tracks: [],
    artists: [{ artist: { name: 'A' } }],
  });
  const files = [
    { uri: 'file:/covers/cover-1.jpg', size: 10, modifiedAt: NOW - 10 * DAY },
    { uri: 'file:/covers/stary.jpg', size: 20, modifiedAt: NOW - 2 * DAY },
    { uri: 'file:/covers/swiezy.jpg', size: 30, modifiedAt: NOW - ORPHAN_MIN_AGE_MS + 1000 },
  ];
  const deleted: string[] = [];
  return { db, files, deleted, deleteFiles: (uris: string[]) => deleted.push(...uris) };
}

test('usuwa tylko nieużywane pliki starsze niż 24 h i zapamiętuje czas', () => {
  const { db, files, deleted, deleteFiles } = setup();
  const store = memoryStore();

  const result = runOrphanCleanup({ db, store, listImageFiles: () => files, deleteFiles, now: NOW });

  expect(result).toEqual({ count: 1, bytes: 20 });
  expect(deleted).toEqual(['file:/covers/stary.jpg']);
  expect(store.data['shelfi.orphanCleanupAt']).toBe(String(NOW));
});

test('nie sprząta częściej niż raz na dobę', () => {
  const { db, files, deleted, deleteFiles } = setup();
  const store = memoryStore({ 'shelfi.orphanCleanupAt': String(NOW - ORPHAN_CLEANUP_INTERVAL_MS + 1000) });

  expect(runOrphanCleanup({ db, store, listImageFiles: () => files, deleteFiles, now: NOW })).toBeNull();
  expect(deleted).toEqual([]);
});

test('uszkodzony zapis czasu nie blokuje sprzątania', () => {
  const { db, files, deleted, deleteFiles } = setup();
  const store = memoryStore({ 'shelfi.orphanCleanupAt': 'xyz' });

  runOrphanCleanup({ db, store, listImageFiles: () => files, deleteFiles, now: NOW });
  expect(deleted).toEqual(['file:/covers/stary.jpg']);
});
