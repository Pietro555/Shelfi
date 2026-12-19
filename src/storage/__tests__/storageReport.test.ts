import type { ImageKind, ImageRef } from '../imageRefs';
import { buildStorageReport } from '../storageReport';

const refs = (r: Partial<Record<ImageKind, ImageRef[]>>): Record<ImageKind, ImageRef[]> => ({
  covers: [],
  discImages: [],
  artistImages: [],
  ...r,
});

test('łączy odwołania z bazy z plikami po nazwie, liczy nieużywane, kopie i sumę', () => {
  const report = buildStorageReport({
    refs: refs({
      covers: [
        { path: 'file:///data/covers/cover-1.jpg', clearable: true },
        { path: 'file:///data/covers/cover-2.jpg', clearable: false },
        { path: 'file:///data/covers/brak-pliku.jpg', clearable: true },
      ],
      discImages: [{ path: 'file:///data/covers/disc-1.jpg', clearable: true }],
      artistImages: [{ path: 'https://upload.wikimedia.org/a.jpg', clearable: true }],
    }),
    imageFiles: [
      { uri: 'file:/data/covers/cover-1.jpg', size: 100 },
      { uri: 'file:/data/covers/cover-2.jpg', size: 200 },
      { uri: 'file:/data/covers/disc-1.jpg', size: 50 },
      { uri: 'file:/data/covers/artist-stary.jpg', size: 30 },
    ],
    backupFiles: [{ uri: 'file:/cache/shelfi-kopia-2026-12-01.json', size: 1000 }],
    databaseBytes: 4096,
  });

  expect(report.covers).toEqual({ count: 2, bytes: 300, clearableCount: 2, clearableBytes: 100, keptCount: 1 });
  expect(report.discImages).toEqual({ count: 1, bytes: 50, clearableCount: 1, clearableBytes: 50, keptCount: 0 });
  expect(report.artistImages).toEqual({ count: 0, bytes: 0, clearableCount: 1, clearableBytes: 0, keptCount: 0 });
  expect(report.orphans).toEqual({ count: 1, bytes: 30, uris: ['file:/data/covers/artist-stary.jpg'] });
  expect(report.backups).toEqual({ count: 1, bytes: 1000, uris: ['file:/cache/shelfi-kopia-2026-12-01.json'] });
  expect(report.databaseBytes).toBe(4096);
  expect(report.totalBytes).toBe(300 + 50 + 30 + 1000 + 4096);
});

test('plik użyty w dwóch kategoriach liczy się raz, w pierwszej', () => {
  const shared = 'file:///covers/cover-1.jpg';
  const report = buildStorageReport({
    refs: refs({
      covers: [{ path: shared, clearable: true }],
      discImages: [{ path: shared, clearable: true }],
    }),
    imageFiles: [{ uri: shared, size: 100 }],
    backupFiles: [],
    databaseBytes: 0,
  });
  expect(report.covers.count).toBe(1);
  expect(report.discImages.count).toBe(0);
  expect(report.totalBytes).toBe(100);
  // Zdjęcie płyty da się wyczyścić, ale plik zostaje, bo używa go okładka.
  expect(report.discImages).toMatchObject({ clearableCount: 1, clearableBytes: 0 });
  expect(report.covers).toMatchObject({ clearableCount: 1, clearableBytes: 0 });
});

test('świeże pliki bez odwołania (np. pobierane właśnie do podglądu płyty) nie są nieużywane', () => {
  const now = 1_000_000_000;
  const report = buildStorageReport({
    refs: refs({}),
    imageFiles: [
      { uri: 'file:///covers/cover-swiezy.jpg', size: 10, modifiedAt: now - 60 * 60_000 },
      { uri: 'file:///covers/cover-stary.jpg', size: 20, modifiedAt: now - 25 * 60 * 60_000 },
      { uri: 'file:///covers/cover-bez-daty.jpg', size: 30, modifiedAt: null },
    ],
    backupFiles: [],
    databaseBytes: 0,
    now,
  });
  expect(report.orphans.uris).toEqual(['file:///covers/cover-stary.jpg', 'file:///covers/cover-bez-daty.jpg']);
});

test('brakujące pliki: ścieżki lokalne z bazy bez pliku na dysku, każda raz; adresy zdalne pomijane', () => {
  const report = buildStorageReport({
    refs: refs({
      covers: [
        { path: 'file:///data/covers/cover-1.jpg', clearable: true },
        { path: 'file:///data/covers/brak-1.jpg', clearable: false },
      ],
      discImages: [{ path: 'file:///data/covers/brak-1.jpg', clearable: true }],
      artistImages: [
        { path: 'file:///data/covers/brak-2.jpg', clearable: true },
        { path: 'https://upload.wikimedia.org/a.jpg', clearable: true },
      ],
    }),
    imageFiles: [{ uri: 'file:/data/covers/cover-1.jpg', size: 100 }],
    backupFiles: [],
    databaseBytes: 0,
  });

  expect(report.missing).toEqual({
    count: 2,
    paths: ['file:///data/covers/brak-1.jpg', 'file:///data/covers/brak-2.jpg'],
  });
});
