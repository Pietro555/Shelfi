import { appLog } from '@/log/log';
import { NetworkError, USER_AGENT } from '@/musicbrainz/client';
import { deleteCoverFile, downloadCoverFile, downloadImageFile, saveCoverFromDevice } from '../coverFiles';

const mockDownload = jest.fn();
const mockDeleted: string[] = [];
const mockCopied: string[] = [];
jest.mock('expo-file-system', () => {
  class Directory {
    uri: string;
    exists = true;
    constructor(...parts: unknown[]) {
      this.uri = parts.map(String).join('/');
    }
    create() {}
  }
  class File {
    uri: string;
    exists = true;
    constructor(...parts: unknown[]) {
      this.uri = parts
        .map((p) => (typeof p === 'object' && p && 'uri' in p ? (p as { uri: string }).uri : String(p)))
        .join('/');
    }
    delete() {
      mockDeleted.push(this.uri);
    }
    /** Jak w SDK 58: `copy` asynchroniczne, plik powstaje dopiero później. */
    copy() {
      return new Promise(() => {});
    }
    copySync(target: { uri: string }) {
      mockCopied.push(target.uri);
    }
    static downloadFileAsync = (...args: unknown[]) => mockDownload(...args);
  }
  return { Directory, File, Paths: { document: 'file:///doc' } };
});

test('pobieranie obrazów wysyła User-Agent Shelfi (Wikimedia odrzuca domyślny)', async () => {
  mockDownload.mockResolvedValue({ uri: 'file:///doc/covers/a.jpg' });
  await expect(downloadCoverFile('https://upload.wikimedia.org/x.jpg', 'a.jpg')).resolves.toBe(
    'file:///doc/covers/a.jpg',
  );
  expect(mockDownload).toHaveBeenCalledWith(
    'https://upload.wikimedia.org/x.jpg',
    expect.anything(),
    expect.objectContaining({ headers: expect.objectContaining({ 'User-Agent': USER_AGENT }) }),
  );
});

test('deleteCoverFile kasuje lokalny plik, pomija pustą ścieżkę i adres zdalny', () => {
  mockDeleted.length = 0;
  deleteCoverFile('file:///doc/covers/a.jpg');
  deleteCoverFile('');
  deleteCoverFile(null);
  deleteCoverFile('https://x/y.jpg');
  expect(mockDeleted).toEqual(['file:///doc/covers/a.jpg']);
});

test('saveCoverFromDevice zwraca ścieżkę dopiero po skopiowaniu pliku', () => {
  const path = saveCoverFromDevice('file:///picker/zdjecie.jpg');
  expect(mockCopied).toEqual([path]);
  expect(path).toMatch(/^file:\/\/\/doc\/covers\/own-.*\.jpg$/);
});

describe('błędy pobierania obrazu', () => {
  const fail = (message: string) => mockDownload.mockRejectedValueOnce(new Error(message));

  test('404 = okładki nie ma', async () => {
    fail('Unable to download a file: response has status: 404');
    await expect(downloadCoverFile('https://caa/x', 'a.jpg')).resolves.toBeNull();
  });

  test('przeciążony serwer i brak połączenia to NetworkError (do ponowienia), z wpisem w logu', async () => {
    appLog.clear();
    fail('Unable to download a file: response has status: 503');
    await expect(downloadCoverFile('https://caa/x', 'a.jpg')).rejects.toMatchObject({
      name: 'NetworkError',
      busy: true,
    });
    fail('Unable to resolve host "archive.org"');
    await expect(downloadImageFile('https://wiki/x', 'artist')).rejects.toMatchObject({
      name: 'NetworkError',
      busy: false,
    });
    expect(appLog.entries().map((e) => e.tag)).toEqual(['obrazy', 'obrazy']);
    expect(appLog.entries()[0].text).toContain('503');
  });

  test('inny kod HTTP to zwykły błąd', async () => {
    fail('Unable to download a file: response has status: 403');
    const error = await downloadImageFile('https://wiki/x', 'artist').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(NetworkError);
  });
});
