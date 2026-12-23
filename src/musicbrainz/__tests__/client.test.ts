import searchBarcode from '../__fixtures__/search-barcode.json';
import searchText from '../__fixtures__/search-text.json';
import { createMusicBrainzClient, NetworkError, sortCandidates, type Fetch } from '../client';
import { formatClause } from '../formatQuery';
import { OfflineError } from '@/offline/offlineMode';

// Wersja aplikacji pochodzi z package.json; w teście stała, żeby sprawdzić, że trafia do nagłówka.
jest.mock('@/appVersion', () => ({ APP_VERSION: '9.8.7' }));

const USER_AGENT = 'Shelfi/9.8.7 ( https://github.com/Pietro555/Shelfi )';

function fakeFetch(body: unknown, status = 200) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const fetch = (async (url: string, init?: RequestInit) => {
    calls.push({
      url: String(url),
      headers: (init?.headers ?? {}) as Record<string, string>,
    });
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as unknown as Fetch;
  return { fetch, calls };
}

function noWait() {
  return { now: () => 0, sleep: async () => {} };
}

test('searchReleases po kodzie pyta o oba warianty i wysyła User-Agent', async () => {
  const { fetch, calls } = fakeFetch(searchBarcode);
  await createMusicBrainzClient({ fetch, ...noWait() }).searchReleases({
    barcode: '724384260927',
  });
  const url = new URL(calls[0].url);
  expect(url.origin + url.pathname).toBe('https://musicbrainz.org/ws/2/release');
  expect(url.searchParams.get('query')).toBe('barcode:724384260927 OR barcode:0724384260927');
  expect(url.searchParams.get('fmt')).toBe('json');
  expect(calls[0].headers['User-Agent']).toBe(USER_AGENT);
});

test('nieprawidłowy kod zwraca [] bez zapytania', async () => {
  const { fetch, calls } = fakeFetch(searchBarcode);
  const result = await createMusicBrainzClient({
    fetch,
    ...noWait(),
  }).searchReleases({ barcode: '123' });
  expect(result).toEqual([]);
  expect(calls).toHaveLength(0);
});

test('zapytanie tekstowe: dowolne ze słów w tytule lub u artysty, 50 wyników, jedno zapytanie', async () => {
  const { fetch, calls } = fakeFetch(searchText);
  await createMusicBrainzClient({ fetch, ...noWait() }).searchReleases({ text: '  Ed Sheeran   Play ' });
  const params = new URL(calls[0].url).searchParams;
  // Zapytanie z AND dla każdego słowa okazało się za ciężkie (MusicBrainz odpowiadał 503 „server is busy”).
  expect(params.get('query')).toBe('release:(ed sheeran play) OR artist:(ed sheeran play)^2');
  expect(params.get('limit')).toBe('50');
  expect(calls).toHaveLength(1);
});

test('znaki specjalne i słowa-operatory Lucene w zapytaniu są neutralizowane', async () => {
  const { fetch, calls } = fakeFetch(searchText);
  await createMusicBrainzClient({ fetch, ...noWait() }).searchReleases({ text: 'AC/DC: "Back" AND (in)' });
  expect(new URL(calls[0].url).searchParams.get('query')).toBe(
    'release:(ac\\/dc\\: \\"back\\" and \\(in\\)) OR artist:(ac\\/dc\\: \\"back\\" and \\(in\\))^2',
  );
});

test('zapytanie z tolerancją literówek: ~1/~2 po escapowaniu, krótkie słowa dokładnie', async () => {
  const { fetch, calls } = fakeFetch(searchText);
  await createMusicBrainzClient({ fetch, ...noWait() }).searchReleasesPage({
    text: 'Metalica AC/DC u2 nevermindd',
    fuzzy: true,
  });
  expect(new URL(calls[0].url).searchParams.get('query')).toBe(
    'release:(metalica~2 ac\\/dc~1 u2 nevermindd~2) OR artist:(metalica~2 ac\\/dc~1 u2 nevermindd~2)^2',
  );
});

test('filtr nośnika dokłada warunek format do zapytania tekstowego, kod kreskowy go pomija', async () => {
  const { fetch, calls } = fakeFetch(searchText);
  const client = createMusicBrainzClient({ fetch, ...noWait() });
  await client.searchReleasesPage({ text: 'play', formats: ['VINYL'] });
  expect(new URL(calls[0].url).searchParams.get('query')).toBe(
    `(release:(play) OR artist:(play)^2) AND ${formatClause(['VINYL'])}`,
  );
  await client.searchReleasesPage({ text: 'play', formats: ['CD', 'VINYL', 'OTHER'] });
  expect(new URL(calls[1].url).searchParams.get('query')).toBe('release:(play) OR artist:(play)^2');
  await client.searchReleasesPage({ barcode: '724384260927', formats: ['VINYL'] });
  expect(new URL(calls[2].url).searchParams.get('query')).toBe('barcode:724384260927 OR barcode:0724384260927');
});

test('searchReleasesPage podaje liczbę wszystkich pasujących wydań', async () => {
  const { fetch } = fakeFetch({ ...searchText, count: 1234 });
  const page = await createMusicBrainzClient({ fetch, ...noWait() }).searchReleasesPage({ text: 'play' });
  expect(page.total).toBe(1234);
  expect(page.results).toHaveLength(1);
});

test('mapuje kandydata: tytuł, artistCredit z joinphrase, rok, kraj, wytwórnia, formaty, miniatura', async () => {
  const { fetch } = fakeFetch(searchText);
  const [c] = await createMusicBrainzClient({
    fetch,
    ...noWait(),
  }).searchReleases({ text: 'bridge' });
  expect(c).toEqual({
    mbid: 'sg000000-0000-0000-0000-000000000003',
    releaseGroupMbid: null,
    title: 'Bridge Over Troubled Water',
    artistCredit: 'Simon & Garfunkel',
    year: 1970,
    country: 'US',
    label: null,
    catalogNumber: null,
    barcode: null,
    formats: ['CD', 'CD'],
    trackCount: 13,
    thumbnailUrl: 'https://coverartarchive.org/release/sg000000-0000-0000-0000-000000000003/front-250',
  });
});

test('sortCandidates stawia CD przed winylem', async () => {
  const { fetch } = fakeFetch(searchBarcode);
  const results = await createMusicBrainzClient({
    fetch,
    ...noWait(),
  }).searchReleases({ barcode: '0724384260927' });
  expect(sortCandidates(results).map((r) => r.formats[0])).toEqual(['CD', '12" Vinyl']);
  expect(results[0]).toMatchObject({
    label: 'Apple Records',
    year: 1969,
    releaseGroupMbid: '9162580e-5df4-32de-80cc-f45a8d8a9b1d',
  });
});

test('kolejne zapytania czekają ≥ 1100 ms', async () => {
  let clock = 1000;
  const sleeps: number[] = [];
  const { fetch } = fakeFetch(searchText);
  const mb = createMusicBrainzClient({
    fetch,
    now: () => clock,
    sleep: async (ms) => {
      sleeps.push(ms);
      clock += ms;
    },
  });
  await mb.searchReleases({ text: 'a' });
  clock += 200;
  await mb.searchReleases({ text: 'b' });
  expect(sleeps).toEqual([900]);
});

test('HTTP 503 i odrzucony fetch dają NetworkError', async () => {
  const { fetch } = fakeFetch({ error: 'busy' }, 503);
  await expect(
    createMusicBrainzClient({ fetch, ...noWait() }).searchReleases({
      text: 'a',
    }),
  ).rejects.toBeInstanceOf(NetworkError);
  const failing = (async () => {
    throw new TypeError('Network request failed');
  }) as unknown as Fetch;
  await expect(
    createMusicBrainzClient({ fetch: failing, ...noWait() }).searchReleases({
      text: 'a',
    }),
  ).rejects.toBeInstanceOf(NetworkError);
});

test('getRelease prosi o utwory, artystów, wytwórnie i grupę wydań', async () => {
  const { fetch, calls } = fakeFetch({ id: 'x', title: 'X', media: [] });
  await createMusicBrainzClient({ fetch, ...noWait() }).getRelease('x');
  const url = new URL(calls[0].url);
  expect(url.pathname).toBe('/ws/2/release/x');
  expect(url.searchParams.get('inc')).toBe('recordings artist-credits labels release-groups media genres url-rels');
});

describe('ponawianie przy chwilowych błędach', () => {
  function sequenceFetch(steps: ('throw' | number)[], body: unknown) {
    let i = 0;
    const fetch = (async () => {
      const step = steps[Math.min(i++, steps.length - 1)];
      if (step === 'throw') {
        throw new TypeError('unexpected end of stream');
      }
      return new Response(JSON.stringify(body), { status: step });
    }) as unknown as Fetch;
    return { fetch, attempts: () => i };
  }

  test('zerwane połączenie przy pierwszej próbie – ponawia i zwraca wyniki', async () => {
    const { fetch, attempts } = sequenceFetch(['throw', 200], searchText);
    const results = await createMusicBrainzClient({ fetch, ...noWait() }).searchReleases({ text: 'a' });
    expect(results).toHaveLength(1);
    expect(attempts()).toBe(2);
  });

  test('HTTP 503 (limit MusicBrainz) – ponawia i zwraca wyniki', async () => {
    const { fetch, attempts } = sequenceFetch([503, 200], searchText);
    await expect(createMusicBrainzClient({ fetch, ...noWait() }).searchReleases({ text: 'a' })).resolves.toHaveLength(
      1,
    );
    expect(attempts()).toBe(2);
  });

  test('przeciążenie (503): 5 prób, od drugiej lżejsze zapytanie (25 wyników)', async () => {
    const urls: string[] = [];
    const fetch = (async (url: string) => {
      urls.push(String(url));
      return new Response('{}', { status: 503 });
    }) as unknown as Fetch;
    const error = await createMusicBrainzClient({ fetch, ...noWait() })
      .searchReleases({ text: 'a' })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as Error).message).toBe('5 prób: MusicBrainz jest przeciążony (HTTP 503)');
    expect(urls.map((u) => new URL(u).searchParams.get('limit'))).toEqual(['50', '25', '25', '25', '25']);
  });

  test('po 3 nieudanych próbach NetworkError z przyczyną w komunikacie', async () => {
    const { fetch, attempts } = sequenceFetch([500], searchText);
    const error = await createMusicBrainzClient({ fetch, ...noWait() })
      .searchReleases({ text: 'a' })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as Error).message).toContain('HTTP 500');
    expect(attempts()).toBe(3);
  });

  // Prawdziwe przeplatanie zapytań: zegar i przerwy z fałszywych timerów Jesta (domyślne `now` i `sleep` klienta).
  async function timedRun(
    statuses: number[],
    body: unknown,
    run: (c: ReturnType<typeof createMusicBrainzClient>) => Promise<unknown>,
  ) {
    jest.useFakeTimers({ now: 0 });
    try {
      const starts: { t: number; status: number }[] = [];
      let i = 0;
      const fetch = (async () => {
        const status = statuses[i++] ?? 200;
        starts.push({ t: Date.now(), status });
        return new Response(JSON.stringify(body), { status });
      }) as unknown as Fetch;
      const done = run(createMusicBrainzClient({ fetch }));
      await jest.runAllTimersAsync();
      await done;
      return starts;
    } finally {
      jest.useRealTimers();
    }
  }

  test('po 503 przerwa obowiązuje wszystkie zapytania z kolejki, nie tylko ponawiane', async () => {
    // Skanowanie seryjne: kilka wyszukiwań czeka w kolejce. Gdy jedno dostało 503, kolejne nie mogą pytać dalej
    // co 1,1 s, bo przeciążenie/limit się przedłuża i trzecia płyta kończy się błędem.
    const starts = await timedRun([503], searchBarcode, (c) =>
      Promise.all(['724384260927', '5099750442227', '0602537347223'].map((barcode) => c.searchReleases({ barcode }))),
    );
    expect(starts).toHaveLength(4);
    for (const s of starts.slice(1)) expect(s.t).toBeGreaterThanOrEqual(2000);
  });

  test('kolejne 503 (także z innych zapytań) wydłużają wspólną przerwę, udane zapytanie ją zeruje', async () => {
    const starts = await timedRun([503, 503, 200, 200, 503, 200], searchText, async (c) => {
      await Promise.all([c.searchReleases({ text: 'a' }), c.searchReleases({ text: 'b' })]);
      await c.searchReleases({ text: 'c' });
    });
    // a: 503 → przerwa 2 s; b: 503 → 4 s; a, b (co 1,1 s) – sukces zeruje; c: 503 → znów 2 s.
    expect(starts.map((s) => s.t)).toEqual([0, 2000, 6000, 7100, 8200, 10200]);
  });

  test('przy 503 czeka dłużej: wg Retry-After (maks. 10 s), bez niego 2 s, potem 4 s', async () => {
    const sleeps: number[] = [];
    const statuses = [
      new Response('{}', { status: 503, headers: { 'Retry-After': '3' } }),
      new Response('{}', { status: 503 }),
      new Response(JSON.stringify(searchText), { status: 200 }),
    ];
    let i = 0;
    const fetch = (async () => statuses[i++]) as unknown as Fetch;
    const client = createMusicBrainzClient({
      fetch,
      now: () => 0,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    await expect(client.searchReleases({ text: 'a' })).resolves.toHaveLength(1);
    expect(sleeps.filter((ms) => ms >= 2000)).toEqual([3000, 4000]);
  });

  test('różne powody prób – komunikat podaje każdą próbę', async () => {
    const { fetch } = sequenceFetch(['throw', 503, 'throw'], searchText);
    const error = await createMusicBrainzClient({ fetch, ...noWait() })
      .searchReleases({ text: 'a' })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as Error).message).toBe(
      'próba 1: Brak połączenia z internetem (unexpected end of stream); ' +
        'próba 2: MusicBrainz jest przeciążony (HTTP 503); ' +
        'próba 3: Brak połączenia z internetem (unexpected end of stream)',
    );
  });

  test('ten sam powód we wszystkich próbach – podany raz z liczbą prób', async () => {
    const { fetch } = sequenceFetch(['throw'], searchText);
    const error = await createMusicBrainzClient({ fetch, ...noWait() })
      .searchReleases({ text: 'a' })
      .catch((e: unknown) => e);
    expect((error as Error).message).toBe('3 próby: Brak połączenia z internetem (unexpected end of stream)');
  });
});

test('browseReleaseGroups pyta o albumy i EP-ki artysty stronami po 100', async () => {
  const { fetch, calls } = fakeFetch({ 'release-groups': [] });
  await createMusicBrainzClient({ fetch, ...noWait() }).browseReleaseGroups('abc-123', 200);
  const url = new URL(calls[0].url);
  expect(url.origin + url.pathname).toBe('https://musicbrainz.org/ws/2/release-group');
  expect(url.searchParams.get('artist')).toBe('abc-123');
  expect(url.searchParams.get('type')).toBe('album|ep');
  expect(url.searchParams.get('limit')).toBe('100');
  expect(url.searchParams.get('offset')).toBe('200');
  expect(url.searchParams.get('fmt')).toBe('json');
  expect(calls[0].headers['User-Agent']).toBe(USER_AGENT);
});

test('getReleaseGroupGenres pyta o gatunki grupy wydań', async () => {
  const { fetch, calls } = fakeFetch({ id: 'rg', genres: [{ name: 'rock', count: 3 }] });
  const genres = await createMusicBrainzClient({ fetch, ...noWait() }).getReleaseGroupGenres('rg');
  const url = new URL(calls[0].url);
  expect(url.pathname).toBe('/ws/2/release-group/rg');
  expect(url.searchParams.get('inc')).toBe('genres');
  expect(genres).toEqual([{ name: 'rock', count: 3 }]);
});

test('getReleaseDetails: lekkie zapytanie o gatunki, linki i grupę wydań', async () => {
  const { fetch, calls } = fakeFetch({
    id: 'r',
    genres: [{ name: 'jazz', count: 1 }],
    relations: [{ type: 'streaming', url: { resource: 'https://open.spotify.com/album/s' } }],
    'release-group': { id: 'rg' },
  });
  const details = await createMusicBrainzClient({ fetch, ...noWait() }).getReleaseDetails('r');
  expect(new URL(calls[0].url).searchParams.get('inc')).toBe('genres url-rels release-groups');
  expect(details).toEqual({
    genres: ['jazz'],
    spotifyUrl: 'https://open.spotify.com/album/s',
    youtubeUrl: null,
    releaseGroupMbid: 'rg',
  });
});

test('getReleaseGroupLinks: linki z wszystkich wydań grupy (np. cyfrowego, gdy CD ich nie ma)', async () => {
  const { fetch, calls } = fakeFetch({
    releases: [
      { id: 'cd', relations: [] },
      { id: 'digital', relations: [{ type: 'free streaming', url: { resource: 'https://open.spotify.com/album/s' } }] },
      {
        id: 'yt',
        relations: [{ type: 'free streaming', url: { resource: 'https://music.youtube.com/playlist?list=y' } }],
      },
    ],
  });
  const links = await createMusicBrainzClient({ fetch, ...noWait() }).getReleaseGroupLinks('rg');
  const url = new URL(calls[0].url);
  expect(url.pathname).toBe('/ws/2/release');
  expect(url.searchParams.get('release-group')).toBe('rg');
  expect(url.searchParams.get('inc')).toBe('url-rels');
  expect(url.searchParams.get('limit')).toBe('100');
  expect(links).toEqual({
    spotifyUrl: 'https://open.spotify.com/album/s',
    youtubeUrl: 'https://music.youtube.com/playlist?list=y',
  });
});

test('browseGroupReleases: wydania grupy z nośnikami i wytwórniami, CD na górze', async () => {
  const { fetch, calls } = fakeFetch({
    releases: [
      { id: 'lp', title: 'Meteora', date: '2013', media: [{ format: '12" Vinyl' }] },
      { id: 'cd', title: 'Meteora', date: '2003-03-25', country: 'US', media: [{ format: 'CD', 'track-count': 13 }] },
    ],
  });
  const results = await createMusicBrainzClient({ fetch, ...noWait() }).browseGroupReleases('rg-met');
  const url = new URL(calls[0].url);
  expect(url.pathname).toBe('/ws/2/release');
  expect(url.searchParams.get('release-group')).toBe('rg-met');
  expect(url.searchParams.get('inc')).toBe('labels media artist-credits');
  expect(url.searchParams.get('limit')).toBe('100');
  expect(results.map((r) => [r.mbid, r.year, r.releaseGroupMbid])).toEqual([
    ['cd', 2003, 'rg-met'],
    ['lp', 2013, 'rg-met'],
  ]);
});

test('tryb offline (OfflineError z fetch) przechodzi dalej bez ponawiania', async () => {
  const fetch = jest.fn().mockRejectedValue(new OfflineError());
  const sleep = jest.fn(async () => {});
  await expect(
    createMusicBrainzClient({ fetch: fetch as unknown as Fetch, now: () => 0, sleep }).searchReleases({ text: 'play' }),
  ).rejects.toBeInstanceOf(OfflineError);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(sleep).not.toHaveBeenCalled();
});

describe('zapytania w tle (`background`)', () => {
  /** Klient, którego kolejne zapytania czekają na zwolnienie; zapisuje ścieżki w kolejności wysłania. */
  function gated() {
    const sent: string[] = [];
    const release: (() => void)[] = [];
    const fetch = ((url: string) => {
      const u = new URL(url);
      sent.push(u.searchParams.get('query') ?? u.pathname.replace('/ws/2/', ''));
      return new Promise<Response>((r) => release.push(() => r(new Response('{}', { status: 200 }))));
    }) as unknown as Fetch;
    const next = async () => {
      release.shift()!();
      await new Promise((r) => setTimeout(r, 0));
    };
    return { client: createMusicBrainzClient({ fetch, ...noWait() }), sent, next };
  }

  test('ustępują zwykłym: wyszukanie kodu wyprzedza czekające uzupełnianie', async () => {
    const { client, sent, next } = gated();
    const all = [
      client.background.getReleaseGroupGenres('a'),
      client.background.getReleaseGroupGenres('b'),
      client.background.getReleaseGroupGenres('c'),
      client.searchReleases({ barcode: '5901234123457' }),
    ];
    await new Promise((r) => setTimeout(r, 0));
    await next();
    await next();
    await next();
    await next();
    await Promise.all(all);
    expect(sent).toEqual(['release-group/a', 'barcode:5901234123457', 'release-group/b', 'release-group/c']);
  });

  test('wyszukanie dodane w trakcie przerwy między zapytaniami też idzie pierwsze, a odstęp jest wspólny', async () => {
    jest.useFakeTimers({ now: 0 });
    try {
      const starts: [number, string][] = [];
      const fetch = (async (url: string) => {
        starts.push([Date.now(), new URL(url).pathname.replace('/ws/2/', '')]);
        return new Response('{}', { status: 200 });
      }) as unknown as Fetch;
      const client = createMusicBrainzClient({ fetch });
      const a = client.background.getReleaseGroupGenres('a');
      const b = client.background.getReleaseGroupGenres('b');
      await jest.advanceTimersByTimeAsync(500);
      const search = client.searchReleases({ barcode: '5901234123457' });
      await jest.runAllTimersAsync();
      await Promise.all([a, b, search]);
      expect(starts).toEqual([
        [0, 'release-group/a'],
        [1100, 'release'],
        [2200, 'release-group/b'],
      ]);
    } finally {
      jest.useRealTimers();
    }
  });

  test('przerwa po 503 z tła obowiązuje też zwykłe zapytania', async () => {
    jest.useFakeTimers({ now: 0 });
    try {
      const starts: number[] = [];
      const fetch = (async () => {
        starts.push(Date.now());
        return new Response('{}', { status: starts.length === 1 ? 503 : 200 });
      }) as unknown as Fetch;
      const client = createMusicBrainzClient({ fetch });
      const all = [client.background.getReleaseGroupGenres('a'), client.searchReleases({ text: 'x' })];
      await jest.runAllTimersAsync();
      await Promise.all(all);
      expect(starts).toEqual([0, 2000, 3100]);
    } finally {
      jest.useRealTimers();
    }
  });
});
