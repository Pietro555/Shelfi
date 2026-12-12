import { USER_AGENT } from '@/musicbrainz/client';
import { downloadCoverFile } from '../coverFiles';

const mockDownload = jest.fn();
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
    exists = false;
    constructor(...parts: unknown[]) {
      this.uri = parts
        .map((p) => (typeof p === 'object' && p && 'uri' in p ? (p as { uri: string }).uri : String(p)))
        .join('/');
    }
    delete() {}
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
