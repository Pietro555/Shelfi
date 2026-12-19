import { fetchReleaseNotes, RELEASES_LIST_URL } from '../releaseNotes';

function respond(body: unknown, status = 200): jest.Mock {
  return jest.fn().mockResolvedValue({ ok: status === 200, status, json: () => Promise.resolve(body) });
}

const LIST = [
  { tag_name: 'v1.5.0-beta', body: 'beta', prerelease: true, draft: false },
  { tag_name: 'v1.4.1', body: 'czternaście jeden', prerelease: false, draft: false },
  { tag_name: 'v1.4.0', body: 'czternaście', prerelease: false, draft: false },
  { tag_name: 'v1.3.4', body: 'szkic', prerelease: false, draft: true },
  { tag_name: 'v1.3.3', body: 'trzynaście trzy', prerelease: false, draft: false },
  { tag_name: 'zły', body: 'x' },
];

test('wersje nowsze od widzianej, do zainstalowanej, od najnowszej', async () => {
  const fetchFn = respond(LIST);
  await expect(fetchReleaseNotes({ after: '1.3.3', upTo: '1.4.1', fetchFn })).resolves.toEqual([
    { version: '1.4.1', body: 'czternaście jeden' },
    { version: '1.4.0', body: 'czternaście' },
  ]);
  expect(fetchFn).toHaveBeenCalledWith(
    RELEASES_LIST_URL,
    expect.objectContaining({ headers: expect.objectContaining({ 'User-Agent': expect.stringContaining('Shelfi/') }) }),
  );
});

test('bez widzianej wersji – tylko zainstalowana', async () => {
  await expect(fetchReleaseNotes({ after: null, upTo: '1.4.0', fetchFn: respond(LIST) })).resolves.toEqual([
    { version: '1.4.0', body: 'czternaście' },
  ]);
});

test('wydanie bez opisu jest pomijane, brak pasujących – pusta lista', async () => {
  const fetchFn = respond([{ tag_name: 'v2.0.0', body: null }, { tag_name: 'v1.9.0', body: '   ' }]);
  await expect(fetchReleaseNotes({ after: '1.8.0', upTo: '2.0.0', fetchFn })).resolves.toEqual([]);
});

test('błąd sieci, zły status albo zła odpowiedź – null', async () => {
  await expect(fetchReleaseNotes({ after: null, upTo: '1.0.0', fetchFn: jest.fn().mockRejectedValue(new Error('x')) })).resolves.toBeNull();
  await expect(fetchReleaseNotes({ after: null, upTo: '1.0.0', fetchFn: respond([], 403) })).resolves.toBeNull();
  await expect(fetchReleaseNotes({ after: null, upTo: '1.0.0', fetchFn: respond({ message: 'x' }) })).resolves.toBeNull();
});
