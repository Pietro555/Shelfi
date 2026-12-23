import { NetworkError, type Fetch } from '@/musicbrainz/client';

import urlRels from '../__fixtures__/artist-url-rels.json';
import entity from '../__fixtures__/wikidata-entity.json';
import summaryPl from '../__fixtures__/wiki-summary-pl.json';
import { fetchArtistBio, fetchArtistBioOrThrow } from '../artistBio';

type Routes = Record<string, { status?: number; body?: unknown } | 'fail'>;

function fakeFetch(routes: Routes) {
  const calls: string[] = [];
  const fetch = (async (url: string) => {
    calls.push(String(url));
    const route = routes[String(url)];
    if (route === 'fail') {
      throw new TypeError('Network request failed');
    }
    if (!route) {
      return new Response('{}', { status: 404 });
    }
    return new Response(JSON.stringify(route.body ?? {}), {
      status: route.status ?? 200,
    });
  }) as unknown as Fetch;
  return { fetch, calls };
}

const WIKIDATA = 'https://www.wikidata.org/wiki/Special:EntityData/Q1299.json';
const PL = 'https://pl.wikipedia.org/api/rest_v1/page/summary/The%20Beatles';
const EN = 'https://en.wikipedia.org/api/rest_v1/page/summary/The%20Beatles';

test('zwraca polski opis, gdy jest plwiki', async () => {
  const { fetch } = fakeFetch({
    [WIKIDATA]: { body: entity },
    [PL]: { body: summaryPl },
  });
  const bio = await fetchArtistBio('b10', {
    mbFetchJson: async () => urlRels,
    fetch,
  });
  expect(bio).toEqual({
    bio: 'The Beatles – brytyjski zespół rockowy założony w 1960 roku w Liverpoolu.',
    bioLang: 'pl',
    bioSourceUrl: 'https://pl.wikipedia.org/wiki/The_Beatles',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/df/The_Fabs.JPG/320px-The_Fabs.JPG',
  });
});

test('bez plwiki bierze enwiki z bioLang en', async () => {
  const enOnly = {
    entities: { Q1299: { sitelinks: { enwiki: { title: 'The Beatles' } } } },
  };
  const { fetch } = fakeFetch({
    [WIKIDATA]: { body: enOnly },
    [EN]: {
      body: {
        extract: 'English rock band.',
        content_urls: {
          desktop: { page: 'https://en.wikipedia.org/wiki/The_Beatles' },
        },
      },
    },
  });
  const bio = await fetchArtistBio('b10', {
    mbFetchJson: async () => urlRels,
    fetch,
  });
  expect(bio).toMatchObject({ bio: 'English rock band.', bioLang: 'en' });
});

test('gdy polski artykuł zwraca 404, próbuje angielskiego', async () => {
  const { fetch } = fakeFetch({
    [WIKIDATA]: { body: entity },
    [PL]: { status: 404 },
    [EN]: {
      body: {
        extract: 'English rock band.',
        content_urls: { desktop: { page: 'u' } },
      },
    },
  });
  expect(await fetchArtistBio('b10', { mbFetchJson: async () => urlRels, fetch })).toMatchObject({ bioLang: 'en' });
});

test('bez relacji wikidata zwraca null bez zapytań do Wikipedii', async () => {
  const { fetch, calls } = fakeFetch({});
  const bio = await fetchArtistBio('b10', {
    mbFetchJson: async () => ({ relations: [] }),
    fetch,
  });
  expect(bio).toBeNull();
  expect(calls).toHaveLength(0);
});

test('brak artykułu (404) zwraca null', async () => {
  const { fetch } = fakeFetch({ [WIKIDATA]: { body: entity } });
  expect(await fetchArtistBio('b10', { mbFetchJson: async () => urlRels, fetch })).toBeNull();
});

test('błąd sieci zwraca null', async () => {
  const { fetch } = fakeFetch({ [WIKIDATA]: 'fail' });
  expect(await fetchArtistBio('b10', { mbFetchJson: async () => urlRels, fetch })).toBeNull();
  expect(
    await fetchArtistBio('b10', {
      mbFetchJson: async () => {
        throw new Error('offline');
      },
      fetch,
    }),
  ).toBeNull();
});

test('zawieszone zapytanie do Wikipedii kończy się po limicie czasu i daje null', async () => {
  const hanging = ((_url: string, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    })) as unknown as Fetch;
  const bio = await fetchArtistBio('b10', { mbFetchJson: async () => urlRels, fetch: hanging, timeoutMs: 20 });
  expect(bio).toBeNull();
});

test('brak thumbnail w artykule → imageUrl: null', async () => {
  const { fetch } = fakeFetch({
    [WIKIDATA]: { body: entity },
    [PL]: { body: { extract: 'Opis', content_urls: { desktop: { page: 'u' } } } },
  });
  const bio = await fetchArtistBio('b10', { mbFetchJson: async () => urlRels, fetch });
  expect(bio?.imageUrl).toBeNull();
});

describe('fetchArtistBioOrThrow – odróżnia „nie ma opisu” od błędu połączenia', () => {
  const mbFetchJson = async () => urlRels;

  test('brak artykułu to null', async () => {
    const { fetch } = fakeFetch({ [WIKIDATA]: { body: { entities: { Q1299: { sitelinks: {} } } } } });
    expect(await fetchArtistBioOrThrow('b10', { mbFetchJson, fetch })).toBeNull();
  });

  test('brak sieci i przeciążony serwer to NetworkError', async () => {
    const down = fakeFetch({ [WIKIDATA]: 'fail' });
    await expect(fetchArtistBioOrThrow('b10', { mbFetchJson, fetch: down.fetch })).rejects.toBeInstanceOf(NetworkError);
    const busy = fakeFetch({ [WIKIDATA]: { body: entity }, [PL]: { status: 429 } });
    await expect(fetchArtistBioOrThrow('b10', { mbFetchJson, fetch: busy.fetch })).rejects.toBeInstanceOf(NetworkError);
  });

  test('błąd MusicBrainz przechodzi dalej', async () => {
    const error = new NetworkError('5 prób: 503', true);
    const { fetch } = fakeFetch({});
    await expect(fetchArtistBioOrThrow('b10', { mbFetchJson: async () => Promise.reject(error), fetch })).rejects.toBe(
      error,
    );
  });
});
