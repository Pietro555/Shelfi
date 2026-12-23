import { coverUrls, downloadCover } from '../covers';

test('coverUrls zwraca wydanie, potem grupę', () => {
  expect(coverUrls('rel', 'rg')).toEqual([
    'https://coverartarchive.org/release/rel/front-500',
    'https://coverartarchive.org/release-group/rg/front-500',
  ]);
});

test('bez grupy tylko wydanie', () => {
  expect(coverUrls('rel', null)).toEqual(['https://coverartarchive.org/release/rel/front-500']);
});

test('downloadCover bierze pierwszą udaną', async () => {
  const tried: string[] = [];
  const path = await downloadCover(['a', 'b', 'c'], {
    download: async (url, fileName) => {
      tried.push(url);
      expect(fileName).toMatch(/^cover-[0-9a-f-]{36}\.jpg$/);
      return url === 'b' ? `/docs/covers/${fileName}` : null;
    },
  });
  expect(tried).toEqual(['a', 'b']);
  expect(path).toMatch(/^\/docs\/covers\/cover-/);
});

test('gdy obie 404 zwraca null (okładki naprawdę nie ma)', async () => {
  expect(await downloadCover(['a', 'b'], { download: async () => null })).toBeNull();
});

test('błąd pobierania to nie brak okładki: próbuje następny adres, a bez wyniku rzuca ten błąd', async () => {
  const error = new Error('HTTP 503');
  const failing = async (url: string) => {
    if (url === 'a') throw error;
    return url === 'b' ? '/b.jpg' : null;
  };
  expect(await downloadCover(['a', 'b'], { download: failing })).toBe('/b.jpg');
  await expect(downloadCover(['a', 'c'], { download: failing })).rejects.toBe(error);
});
