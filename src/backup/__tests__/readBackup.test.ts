import { createTestDb } from '@/db/testing/testDb';
import { addAlbum } from '@/shelf/repository';

import { inspectBackup, readBackupAlbums } from '../readBackup';
import type { BackupAlbum } from '../types';
import { writeBackup } from '../writeBackup';
import { textBackup } from '../testing/textBackup';

const album = (over: Partial<BackupAlbum> = {}): BackupAlbum => ({
  id: 'a',
  mbid: null,
  releaseGroupMbid: null,
  source: 'MANUAL',
  title: 'X',
  year: null,
  label: null,
  barcode: null,
  format: 'CD',
  addedAt: 1,
  notes: null,
  cover: null,
  artists: [{ artist: { name: 'A', image: null }, joinPhrase: null }],
  tracks: [],
  ...over,
});
const file = (albums: unknown[], over: object = {}) =>
  JSON.stringify({ app: 'shelfi', version: 6, exportedAt: 'x', ...over, albums });

async function readAll(text: string, chunk?: number) {
  const albums: BackupAlbum[] = [];
  for await (const a of readBackupAlbums(textBackup(text, chunk))) albums.push(a);
  return albums;
}

const tricky = [
  album({ id: '1', title: 'Zażółć "gęślą" \\ jaźń\\\\' }),
  album({ id: '2', title: '}],"albums":[{', notes: 'linia\nnowa \\"' }),
  album({ id: '3', title: '🎵', tracks: [{ position: 1, title: '[{\\' }] }),
];

test('każdy podział pliku na kawałki daje te same płyty (cudzysłowy, ukośniki, polskie litery, nawiasy w tekście)', async () => {
  const text = file(tricky);
  for (let chunk = 1; chunk <= 40; chunk++) expect(await readAll(text, chunk)).toEqual(tricky);
  expect(await readAll(text, 1_000_000)).toEqual(tricky);
});

test('czyta plik sformatowany z odstępami i pustą kopię', async () => {
  const pretty = JSON.stringify(JSON.parse(file(tricky)), null, 2) + '\n';
  expect(await readAll(pretty, 7)).toEqual(tricky);
  expect(await readAll(file([]))).toEqual([]);
});

test('czyta to, co zapisuje eksport; postęp dochodzi do 100%', async () => {
  const db = createTestDb();
  for (let i = 0; i < 30; i++) {
    addAlbum(db, {
      source: 'MANUAL',
      title: `Płyta ${i}`,
      coverPath: 'c',
      artists: [{ artist: { name: 'Ż' } }],
      tracks: [],
    });
  }
  const parts: string[] = [];
  await writeBackup(db, async () => 'A'.repeat(40_000), { write: async (t) => void parts.push(t) });
  const progress: number[] = [];
  const summary = await inspectBackup(textBackup(parts.join(''), 100_000), (f) => progress.push(f));
  expect(summary).toEqual({ count: 30, short: false });
  expect(progress.at(-1)).toBe(1);
});

test('kopia ucięta w dowolnym miejscu listy → komunikat o niepełnej kopii', async () => {
  const text = file([album({ id: '1' }), album({ id: '2' })]);
  const from = text.indexOf('[') + 1;
  for (let cut = from; cut < text.length; cut++) {
    await expect(readAll(text.slice(0, cut))).rejects.toThrow('Kopia jest niepełna');
  }
});

test.each(['', 'nie-JSON', '{}', '{"app":"shelfi","version":1}', file([], { app: 'inna' }), 'x'.repeat(200_000)])(
  'inny plik (%#) → to nie jest kopia',
  async (text) => {
    await expect(readAll(text, 4096)).rejects.toThrow('To nie jest plik kopii Shelfi.');
  },
);

test('nowsza wersja i uszkodzona płyta mają własne komunikaty', async () => {
  await expect(readAll(file([{ cokolwiek: 1 }], { version: 7 }))).rejects.toThrow('Ta kopia pochodzi z nowszej wersji');
  await expect(readAll(file([album(), album({ title: undefined })]))).rejects.toThrow('(płyta nr 2)');
});
