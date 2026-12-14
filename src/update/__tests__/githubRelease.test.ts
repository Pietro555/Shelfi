import { fetchLatestRelease, RELEASES_URL } from '../githubRelease';

const PAGE = 'https://github.com/Pietro555/Shelfi/releases/tag/v1.3.0';
const APK = 'https://github.com/Pietro555/Shelfi/releases/download/v1.3.0/shelfi-1.3.0.apk';

function respond(body: unknown, status = 200): jest.Mock {
  return jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

test('zwraca wersję i link do APK', async () => {
  const fetchFn = respond({
    tag_name: 'v1.3.0',
    html_url: PAGE,
    assets: [
      { name: 'notes.txt', browser_download_url: 'x' },
      { name: 'shelfi-1.3.0.apk', browser_download_url: APK, size: 60_000_000 },
    ],
  });
  await expect(fetchLatestRelease(fetchFn)).resolves.toEqual({ version: '1.3.0', url: APK, size: 60_000_000 });
  expect(fetchFn).toHaveBeenCalledWith(
    RELEASES_URL,
    expect.objectContaining({ headers: expect.objectContaining({ 'User-Agent': expect.stringContaining('Shelfi/') }) }),
  );
});

test('bez pliku APK (CI jeszcze buduje) – wersja bez linku', async () => {
  const fetchFn = respond({ tag_name: '1.3.0', html_url: PAGE, assets: [] });
  await expect(fetchLatestRelease(fetchFn)).resolves.toEqual({ version: '1.3.0', url: null });
  const noAssets = respond({ tag_name: 'v1.3.0', html_url: PAGE });
  await expect(fetchLatestRelease(noAssets)).resolves.toEqual({ version: '1.3.0', url: null });
});

test('nieprawidłowy rozmiar pliku jest pomijany', async () => {
  const fetchFn = respond({
    tag_name: 'v1.3.0',
    assets: [{ name: 'shelfi-1.3.0.apk', browser_download_url: APK, size: 0 }],
  });
  await expect(fetchLatestRelease(fetchFn)).resolves.toEqual({ version: '1.3.0', url: APK });
});

test('link APK spoza https – jak brak pliku', async () => {
  const fetchFn = respond({
    tag_name: 'v1.3.0',
    assets: [{ name: 'shelfi-1.3.0.apk', browser_download_url: 'http://x.test/shelfi-1.3.0.apk' }],
  });
  await expect(fetchLatestRelease(fetchFn)).resolves.toEqual({ version: '1.3.0', url: null });
});

test('błąd HTTP (limit, repo prywatne) – null', async () => {
  await expect(fetchLatestRelease(respond({ message: 'rate limit' }, 403))).resolves.toBeNull();
  await expect(fetchLatestRelease(respond({ message: 'Not Found' }, 404))).resolves.toBeNull();
});

test('brak sieci – null', async () => {
  const fetchFn = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
  await expect(fetchLatestRelease(fetchFn)).resolves.toBeNull();
});

test('nieprawidłowy tag albo odpowiedź – null', async () => {
  await expect(fetchLatestRelease(respond({ tag_name: 'nightly', html_url: PAGE }))).resolves.toBeNull();
  await expect(fetchLatestRelease(respond(null))).resolves.toBeNull();
  const badJson = jest
    .fn()
    .mockResolvedValue({ ok: true, status: 200, json: () => Promise.reject(new SyntaxError('x')) });
  await expect(fetchLatestRelease(badJson)).resolves.toBeNull();
});
