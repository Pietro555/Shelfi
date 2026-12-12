import { saveBackupToFolder } from '../backupFiles';

const mockWritten: { name: string; mime: string | null; content: string }[] = [];
const mockPick = jest.fn();
jest.mock('expo-file-system', () => {
  class Directory {
    static pickDirectoryAsync = (...args: unknown[]) => mockPick(...args);
  }
  return { Directory, File: class {}, Paths: { cache: 'file:///cache' } };
});

function pickedDir() {
  return {
    createFile(name: string, mime: string | null) {
      return {
        uri: `content://folder/${name}`,
        writeSync: (content: string) => mockWritten.push({ name, mime, content }),
      };
    },
  };
}

beforeEach(() => {
  mockWritten.length = 0;
  mockPick.mockReset();
});

test('zapisuje kopię w wybranym folderze pod nazwą z datą', async () => {
  mockPick.mockResolvedValue(pickedDir());
  const uri = await saveBackupToFolder('{"a":1}', new Date('2026-12-12T10:00:00Z'));
  expect(uri).toBe('content://folder/shelfi-kopia-2026-12-12.json');
  expect(mockWritten).toEqual([{ name: 'shelfi-kopia-2026-12-12.json', mime: 'application/json', content: '{"a":1}' }]);
});

test('anulowanie wyboru folderu zwraca null', async () => {
  mockPick.mockRejectedValue(
    Object.assign(new Error('The file picker was cancelled by the user'), {
      code: 'ERR_PICKER_CANCELLED',
    }),
  );
  await expect(saveBackupToFolder('{}', new Date())).resolves.toBeNull();
  expect(mockWritten).toEqual([]);
});

test('inny błąd wyboru folderu jest przekazywany dalej', async () => {
  mockPick.mockRejectedValue(new Error('boom'));
  await expect(saveBackupToFolder('{}', new Date())).rejects.toThrow('boom');
});
