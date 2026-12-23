import { createTestDb } from '@/db/testing/testDb';
import { addAlbum } from '@/shelf/repository';

import { saveBackupToFolder } from '../backupFiles';
import { parseBackup } from '../parseBackup';

const mockFiles: { name: string; mime: string | null; chunks: string[]; deleted: boolean }[] = [];
const mockPick = jest.fn();
let mockFailWrite = false;
/** Ile bajtów pliku naprawdę trafiło na dysk (`null` = wszystkie). */
let mockCutAt: number | null = null;
jest.mock('expo-file-system', () => {
  class Directory {
    static pickDirectoryAsync = (...args: unknown[]) => mockPick(...args);
  }
  return { Directory, File: class {}, FileMode: { ReadOnly: 'r' }, Paths: { cache: 'file:///cache' } };
});

function pickedDir() {
  return {
    createFile(name: string, mime: string | null) {
      const entry = { name, mime, chunks: [] as string[], deleted: false };
      mockFiles.push(entry);
      return {
        uri: `content://folder/${name}`,
        get exists() {
          return !entry.deleted;
        },
        delete: () => {
          entry.deleted = true;
        },
        write: async (content: string, options?: { append?: boolean }) => {
          if (mockFailWrite) throw new Error('brak miejsca');
          if (!options?.append) entry.chunks.length = 0;
          entry.chunks.push(content);
        },
        open: () => {
          const bytes = Buffer.from(entry.chunks.join('')).subarray(0, mockCutAt ?? undefined);
          return {
            size: bytes.length,
            offset: 0,
            readBytesSync(n: number) {
              return new Uint8Array(bytes.subarray(this.offset, this.offset + n));
            },
            close: () => {},
          };
        },
      };
    },
  };
}

function seededDb() {
  const db = createTestDb();
  addAlbum(db, { source: 'MANUAL', title: 'Demo', artists: [{ artist: { name: 'A' } }], tracks: [] });
  return db;
}

beforeEach(() => {
  mockFiles.length = 0;
  mockPick.mockReset();
  mockFailWrite = false;
  mockCutAt = null;
});

test('zapisuje kopię w wybranym folderze pod nazwą z datą', async () => {
  mockPick.mockResolvedValue(pickedDir());
  const result = await saveBackupToFolder(seededDb(), new Date('2026-12-12T10:00:00Z'));
  expect(result).toEqual({ uri: 'content://folder/shelfi-kopia-2026-12-12.json', count: 1 });
  expect(mockFiles).toHaveLength(1);
  expect(mockFiles[0]).toMatchObject({ name: 'shelfi-kopia-2026-12-12.json', mime: 'application/json' });
  expect(parseBackup(mockFiles[0].chunks.join('')).albums.map((a) => a.title)).toEqual(['Demo']);
});

test('błąd zapisu usuwa niedokończony plik', async () => {
  mockPick.mockResolvedValue(pickedDir());
  mockFailWrite = true;
  await expect(saveBackupToFolder(seededDb(), new Date())).rejects.toThrow('brak miejsca');
  expect(mockFiles[0].deleted).toBe(true);
});

test('plik ucięty mimo zapisu bez błędu: kopia nieudana, plik usunięty', async () => {
  mockPick.mockResolvedValue(pickedDir());
  mockCutAt = 100;
  await expect(saveBackupToFolder(seededDb(), new Date())).rejects.toThrow('plik kopii jest niepełny');
  expect(mockFiles[0].deleted).toBe(true);
});

test('anulowanie wyboru folderu zwraca null', async () => {
  mockPick.mockRejectedValue(
    Object.assign(new Error('The file picker was cancelled by the user'), {
      code: 'ERR_PICKER_CANCELLED',
    }),
  );
  await expect(saveBackupToFolder(seededDb(), new Date())).resolves.toBeNull();
  expect(mockFiles).toEqual([]);
});

test('inny błąd wyboru folderu jest przekazywany dalej', async () => {
  mockPick.mockRejectedValue(new Error('boom'));
  await expect(saveBackupToFolder(seededDb(), new Date())).rejects.toThrow('boom');
});
