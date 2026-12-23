import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import BackupScreen from '@/app/backup';
import { exportBackup } from '@/backup/exportBackup';
import type { ShelfDb } from '@/db/types';
import { createTestDb } from '@/db/testing/testDb';
import { addAlbum, listShelf } from '@/shelf/repository';

/** Pliki telefonu w pamięci: adres → zawartość. */
const mockDisk = new Map<string, Buffer>();
let mockDb: ShelfDb;

jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, router: { push: jest.fn() } }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('@/db/DbProvider', () => ({ useDb: () => mockDb }));
jest.mock('@/backupReminder/notifications', () => ({ refreshBackupReminder: jest.fn() }));
jest.mock('@/backupReminder/reminderStore', () => ({ reminderStore: () => null }));
jest.mock('@/autoBackup/autoBackupNative', () => ({ pickAutoBackupFolder: jest.fn(), runDeviceAutoBackup: jest.fn() }));

jest.mock('expo-file-system', () => {
  const join = (parts: (string | { uri: string })[]) => parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
  class File {
    uri: string;
    lastModified = 1;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    static pickFileAsync = async () => ({ canceled: false, result: new File('file:///picked.json') });
    get exists() {
      return mockDisk.has(this.uri);
    }
    get size() {
      return mockDisk.get(this.uri)?.length ?? 0;
    }
    create() {
      mockDisk.set(this.uri, Buffer.alloc(0));
    }
    delete() {
      if (!mockDisk.delete(this.uri)) throw new Error('brak pliku');
    }
    rename(name: string) {
      const target = this.uri.replace(/[^/]+$/, name);
      mockDisk.set(target, mockDisk.get(this.uri)!);
      mockDisk.delete(this.uri);
      this.uri = target;
    }
    async write(text: string) {
      mockDisk.set(this.uri, Buffer.concat([mockDisk.get(this.uri)!, Buffer.from(text)]));
    }
    writeSync(base64: string) {
      mockDisk.set(this.uri, Buffer.from(base64, 'base64'));
    }
    async base64() {
      return mockDisk.get(this.uri)!.toString('base64');
    }
    open() {
      const bytes = mockDisk.get(this.uri)!;
      return {
        size: bytes.length,
        offset: 0,
        readBytesSync(n: number) {
          const part = new Uint8Array(bytes.subarray(this.offset, this.offset + n));
          this.offset += part.length;
          return part;
        },
        async readBytes(n: number) {
          return this.readBytesSync(n);
        },
        close: () => {},
      };
    }
  }
  class Directory {
    uri: string;
    exists = true;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
  }
  return { File, Directory, FileMode: { ReadOnly: 'r' }, Paths: { document: 'file:///doc', cache: 'file:///cache' } };
});

const alert = jest.spyOn(Alert, 'alert');
const titles = () => listShelf(mockDb).map((a) => a.title);

function seeded(title: string, cover: string): ShelfDb {
  const db = createTestDb();
  addAlbum(db, { source: 'MANUAL', title, coverPath: cover, artists: [{ artist: { name: 'A' } }], tracks: [] });
  return db;
}

/** Stuka przycisk ostatniego okna Alert i czeka na skutek. */
async function tapAlert(label: string) {
  const button = alert.mock.calls.at(-1)![2]!.find((b) => b.text === label)!;
  await act(async () => {
    await button.onPress?.();
  });
}

beforeEach(async () => {
  alert.mockReset();
  mockDisk.clear();
  mockDisk.set('file:///doc/covers/stara.jpg', Buffer.from('okładka'));
  mockDb = seeded('Stara', 'file:///doc/covers/stara.jpg');
  const backup = await exportBackup(seeded('Nowa', 'x'), async () => 'Tk9XQQ==', new Date(0));
  mockDisk.set('file:///picked.json', Buffer.from(JSON.stringify(backup)));
});

async function replaceFromFile() {
  await render(<BackupScreen />);
  await fireEvent.press(screen.getByText('Importuj z pliku'));
  await waitFor(() => expect(alert).toHaveBeenCalledTimes(1));
  await tapAlert('Zastąp');
  await tapAlert('Zastąp');
}

test('„Zastąp” zachowuje poprzednią półkę, a „Przywróć” oddaje ją z okładką i pozwala wrócić jeszcze raz', async () => {
  await replaceFromFile();
  await screen.findByText(/Półka zastąpiona. Płyty z kopii: 1/);
  expect(titles()).toEqual(['Nowa']);
  expect(mockDisk.has('file:///doc/covers/stara.jpg')).toBe(false);

  await fireEvent.press(screen.getByText('Przywróć poprzednią półkę'));
  await waitFor(() => expect(alert).toHaveBeenCalledTimes(3));
  await tapAlert('Przywróć');
  await waitFor(() => expect(titles()).toEqual(['Stara']));
  const cover = listShelf(mockDb)[0].coverPath!;
  expect(mockDisk.get(cover)?.toString()).toBe('okładka');

  expect(mockDisk.get('file:///doc/shelfi-przed-zastapieniem.json')?.toString()).toContain('"Nowa"');
  expect([...mockDisk.keys()].filter((k) => k.includes('nowa.json'))).toEqual([]);
});

test('urwana kopia: komunikat od razu po wyborze pliku, półka bez zmian', async () => {
  mockDisk.set('file:///picked.json', mockDisk.get('file:///picked.json')!.subarray(0, -20));
  await render(<BackupScreen />);
  await fireEvent.press(screen.getByText('Importuj z pliku'));
  await screen.findByText(/Kopia jest niepełna/);
  expect(alert).not.toHaveBeenCalled();
  expect(titles()).toEqual(['Stara']);
});
