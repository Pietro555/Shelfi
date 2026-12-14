import { createTestDb } from '@/db/testing/testDb';
import { addAlbum } from '@/shelf/repository';

import { exportBackup } from '../exportBackup';
import { parseBackup } from '../parseBackup';
import { writeBackup } from '../writeBackup';

function seed(count: number) {
  const db = createTestDb();
  for (let i = 0; i < count; i++) {
    addAlbum(
      db,
      {
        source: 'MANUAL',
        title: `Płyta ${i}`,
        coverPath: `file:///covers/${i}.jpg`,
        artists: [{ artist: { name: `Artysta ${i}` } }],
        tracks: [{ discNo: 1, position: 1, title: 'Utwór "1"', lengthMs: 1000 }],
      },
      100 + i,
    );
  }
  return db;
}

const readImage = async (path: string) => `B64-${path.slice(-5)}`;
const now = new Date('2026-12-14T10:00:00Z');

test('zapis po kawałku daje ten sam JSON co eksport w pamięci', async () => {
  const db = seed(3);
  const chunks: string[] = [];
  const count = await writeBackup(db, readImage, { write: async (t) => void chunks.push(t) }, now);

  expect(count).toBe(3);
  expect(JSON.parse(chunks.join(''))).toEqual(await exportBackup(db, readImage, now));
  expect(parseBackup(chunks.join('')).albums).toHaveLength(3);
});

test('pusta półka to poprawna kopia bez płyt', async () => {
  const chunks: string[] = [];
  const count = await writeBackup(createTestDb(), readImage, { write: async (t) => void chunks.push(t) }, now);
  expect(count).toBe(0);
  expect(parseBackup(chunks.join(''))).toMatchObject({ app: 'shelfi', version: 6, albums: [] });
});

test('nie trzyma całej kolekcji w jednym kawałku', async () => {
  const db = seed(5);
  const big = 'A'.repeat(300_000);
  const chunks: string[] = [];
  await writeBackup(db, async () => big, { write: async (t) => void chunks.push(t) }, now);

  // Każda płyta ma ok. 300 KB okładki, więc żaden kawałek nie zawiera więcej niż dwóch płyt.
  expect(chunks.length).toBeGreaterThanOrEqual(3);
  expect(Math.max(...chunks.map((c) => c.length))).toBeLessThan(700_000);
  expect(parseBackup(chunks.join('')).albums).toHaveLength(5);
});

test('błąd zapisu przerywa kopię', async () => {
  const db = seed(2);
  await expect(
    writeBackup(db, readImage, { write: async () => Promise.reject(new Error('brak miejsca')) }, now),
  ).rejects.toThrow('brak miejsca');
});
