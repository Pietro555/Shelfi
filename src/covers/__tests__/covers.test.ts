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

test('gdy obie 404 zwraca null, a wyjątek pobierania traktuje jak brak', async () => {
  expect(await downloadCover(['a', 'b'], { download: async () => null })).toBeNull();
  expect(
    await downloadCover(['a'], {
      download: async () => {
        throw new Error('offline');
      },
    }),
  ).toBeNull();
});
