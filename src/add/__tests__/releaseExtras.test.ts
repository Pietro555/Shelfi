import type { ArtistBio } from '@/artistBio/artistBio';
import type { NewAlbum } from '@/shelf/types';

import type { KnownArtist } from '../knownArtist';
import { applyExtrasPatch, loadExtras, type ExtrasDeps, type ExtrasPatch } from '../releaseExtras';

const release: NewAlbum = {
  mbid: 'rel',
  releaseGroupMbid: 'rg',
  source: 'MUSICBRAINZ',
  title: 'Bridge',
  artists: [
    { artist: { mbid: 'a1', name: 'Simon' }, joinPhrase: ' & ' },
    { artist: { mbid: null, name: 'Garfunkel' } },
  ],
  tracks: [],
};

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const bio = (imageUrl: string | null = null): ArtistBio => ({
  bio: 'Opis',
  bioLang: 'pl',
  bioSourceUrl: 'u',
  imageUrl,
});

function deps(overrides: Partial<ExtrasDeps> = {}): ExtrasDeps {
  return {
    knownArtist: () => null,
    fetchBio: async () => null,
    downloadArtistImage: async () => null,
    downloadCover: async () => null,
    findDiscImage: async () => null,
    downloadDiscImage: async () => null,
    fetchReleaseGroupGenres: async () => [],
    fetchReleaseGroupLinks: async () => ({ spotifyUrl: null, youtubeUrl: null }),
    ...overrides,
  };
}

async function run(album: NewAlbum, d: ExtrasDeps, discarded: string[] = []) {
  const patches: ExtrasPatch[] = [];
  const files: string[] = [];
  await loadExtras(album, d, {
    patch: (p) => patches.push(p),
    file: (f) => files.push(f),
    discard: (f) => discarded.push(f),
  });
  return { patches, files };
}

test('okładka, zdjęcie płyty i opis artysty startują równolegle', async () => {
  const cover = deferred<string | null>();
  const disc = deferred<string | null>();
  const artist = deferred<ArtistBio | null>();
  const started: string[] = [];
  const done = run(
    release,
    deps({
      downloadCover: (urls) => {
        started.push(`cover:${urls[0]}`);
        return cover.promise;
      },
      findDiscImage: (mbid) => {
        started.push(`disc:${mbid}`);
        return disc.promise;
      },
      fetchBio: (mbid) => {
        started.push(`bio:${mbid}`);
        return artist.promise;
      },
    }),
  );
  await Promise.resolve();
  expect(started).toEqual(['cover:https://coverartarchive.org/release/rel/front-500', 'disc:rel', 'bio:a1']);
  cover.resolve('/f/c.jpg');
  disc.resolve(null);
  artist.resolve(null);
  const { patches, files } = await done;
  expect(patches).toEqual(
    expect.arrayContaining([
      { kind: 'cover', path: '/f/c.jpg' },
      { kind: 'disc', path: null },
    ]),
  );
  expect(files).toEqual(['/f/c.jpg']);
});

test('znany artysta – opis z bazy bez pobierania, jego zdjęcie nie jest plikiem podglądu', async () => {
  const known: KnownArtist = { bio: 'Z bazy', bioLang: 'en', bioSourceUrl: 's', imagePath: '/f/artist-old.jpg' };
  const fetchBio = jest.fn();
  const { patches, files } = await run(release, deps({ knownArtist: (m) => (m === 'a1' ? known : null), fetchBio }));
  expect(fetchBio).not.toHaveBeenCalled();
  expect(patches).toContainEqual({ kind: 'artist', mbid: 'a1', ...known });
  expect(files).toEqual([]);
});

test('nowy artysta ze zdjęciem – pobrane zdjęcie w łatce i w plikach podglądu', async () => {
  const { patches, files } = await run(
    release,
    deps({
      fetchBio: async () => bio('https://img/a1.jpg'),
      downloadArtistImage: async (url) => (url === 'https://img/a1.jpg' ? '/f/artist-new.jpg' : null),
    }),
  );
  expect(patches).toContainEqual({
    kind: 'artist',
    mbid: 'a1',
    bio: 'Opis',
    bioLang: 'pl',
    bioSourceUrl: 'u',
    imagePath: '/f/artist-new.jpg',
  });
  expect(files).toEqual(['/f/artist-new.jpg']);
});

test('błąd pobierania zdjęcia artysty – opis bez zdjęcia', async () => {
  const { patches } = await run(
    release,
    deps({
      fetchBio: async () => bio('https://img/a1.jpg'),
      downloadArtistImage: async () => {
        throw new Error('sieć');
      },
    }),
  );
  expect(patches).toContainEqual(expect.objectContaining({ kind: 'artist', mbid: 'a1', imagePath: null }));
});

test('ten sam artysta dwa razy w opisie – jedno pobranie opisu i zdjęcia', async () => {
  const album: NewAlbum = {
    ...release,
    artists: [
      { artist: { mbid: 'a1', name: 'X' }, joinPhrase: ' feat. ' },
      { artist: { mbid: 'a1', name: 'X' } },
    ],
  };
  const fetchBio = jest.fn(async () => bio('https://img/a1.jpg'));
  const downloadArtistImage = jest.fn(async () => '/f/a.jpg');
  const { patches, files } = await run(album, deps({ fetchBio, downloadArtistImage }));
  expect(fetchBio).toHaveBeenCalledTimes(1);
  expect(downloadArtistImage).toHaveBeenCalledTimes(1);
  expect(patches.filter((p) => p.kind === 'artist')).toHaveLength(1);
  expect(files).toEqual(['/f/a.jpg']);
});

test('błąd okładki nie blokuje reszty, a doładowanie się kończy', async () => {
  const { patches } = await run(
    release,
    deps({
      downloadCover: async () => {
        throw new Error('CAA');
      },
      fetchBio: async () => bio(),
      findDiscImage: async () => 'https://caa/disc.jpg',
      downloadDiscImage: async () => '/f/disc.jpg',
    }),
  );
  expect(patches).toContainEqual({ kind: 'cover', path: null });
  expect(patches).toContainEqual({ kind: 'disc', path: '/f/disc.jpg' });
  expect(patches).toContainEqual(expect.objectContaining({ kind: 'artist', mbid: 'a1' }));
});

test('błąd zdjęcia płyty – łatka z null', async () => {
  const { patches } = await run(
    release,
    deps({
      findDiscImage: async () => {
        throw new Error('CAA');
      },
    }),
  );
  expect(patches).toContainEqual({ kind: 'disc', path: null });
});

test('artysta bez opisu w sieci i bez mbid – brak łatki artysty', async () => {
  const { patches } = await run(release, deps());
  expect(patches.filter((p) => p.kind === 'artist')).toEqual([]);
});

test('album bez mbid (np. z ręcznego) – bez okładki i zdjęcia płyty z CAA', async () => {
  const downloadCover = jest.fn();
  const findDiscImage = jest.fn();
  const { patches } = await run({ ...release, mbid: null }, deps({ downloadCover, findDiscImage }));
  expect(downloadCover).not.toHaveBeenCalled();
  expect(findDiscImage).not.toHaveBeenCalled();
  expect(patches).toContainEqual({ kind: 'cover', path: null });
});

test('zawieszone pobieranie okładki – po limicie czasu łatka null, a spóźniony plik do skasowania', async () => {
  const cover = deferred<string | null>();
  const discarded: string[] = [];
  const { patches, files } = await run(release, deps({ downloadCover: () => cover.promise, timeoutMs: 10 }), discarded);
  expect(patches).toContainEqual({ kind: 'cover', path: null });
  cover.resolve('/f/late-cover.jpg');
  await new Promise((r) => setTimeout(r, 0));
  expect(files).toEqual([]);
  expect(discarded).toEqual(['/f/late-cover.jpg']);
});

test('zawieszone pobieranie zdjęcia artysty – opis bez zdjęcia po limicie czasu', async () => {
  const { patches } = await run(
    release,
    deps({
      fetchBio: async () => bio('https://img/a1.jpg'),
      downloadArtistImage: () => new Promise(() => {}),
      timeoutMs: 10,
    }),
  );
  expect(patches).toContainEqual(expect.objectContaining({ kind: 'artist', mbid: 'a1', imagePath: null }));
});

test('błąd odczytu znanego artysty z bazy – nie przerywa doładowania, artysta pobierany z sieci', async () => {
  const cover = deferred<string | null>();
  let finished = false;
  const done = run(
    release,
    deps({
      knownArtist: () => {
        throw new Error('db');
      },
      fetchBio: async () => bio(),
      downloadCover: () => cover.promise,
    }),
  ).then((r) => {
    finished = true;
    return r;
  });
  await new Promise((r) => setTimeout(r, 0));
  expect(finished).toBe(false);
  cover.resolve('/f/c.jpg');
  const { patches } = await done;
  expect(patches).toContainEqual({ kind: 'cover', path: '/f/c.jpg' });
  expect(patches).toContainEqual(expect.objectContaining({ kind: 'artist', mbid: 'a1', bio: 'Opis' }));
});

describe('gatunki grupy wydań', () => {
  test('gatunki grupy wydań zastępują gatunki wydania', async () => {
    const calls: string[] = [];
    const { patches } = await run(
      { ...release, genres: ['pop'] },
      deps({
        fetchReleaseGroupGenres: async (rg) => {
          calls.push(rg);
          return [
            { name: 'folk rock', count: 4 },
            { name: 'folk', count: 7 },
          ];
        },
      }),
    );
    expect(calls).toEqual(['rg']);
    expect(patches).toContainEqual({ kind: 'genres', genres: ['folk', 'folk rock'] });
  });

  test('grupa bez gatunków – zostają gatunki wydania, a bez nich pusta lista (sprawdzono)', async () => {
    expect((await run({ ...release, genres: ['pop'] }, deps())).patches).toContainEqual({
      kind: 'genres',
      genres: ['pop'],
    });
    expect((await run({ ...release, genres: null }, deps())).patches).toContainEqual({ kind: 'genres', genres: [] });
  });

  test('błąd zapytania – bez łatki (gatunki do uzupełnienia później)', async () => {
    const { patches } = await run(
      release,
      deps({
        fetchReleaseGroupGenres: async () => {
          throw new Error('MB');
        },
      }),
    );
    expect(patches.filter((p) => p.kind === 'genres')).toEqual([]);
  });

  test('bez grupy wydań – bez zapytania i bez łatki', async () => {
    const fetchReleaseGroupGenres = jest.fn();
    const { patches } = await run({ ...release, releaseGroupMbid: null }, deps({ fetchReleaseGroupGenres }));
    expect(fetchReleaseGroupGenres).not.toHaveBeenCalled();
    expect(patches.filter((p) => p.kind === 'genres')).toEqual([]);
  });

  test('applyExtrasPatch ustawia gatunki', () => {
    expect(applyExtrasPatch(release, { kind: 'genres', genres: ['rock'] }).genres).toEqual(['rock']);
  });
});

describe('linki z grupy wydań', () => {
  test('wydanie (np. CD) bez linków – linki z innych wydań grupy', async () => {
    const { patches } = await run(
      release,
      deps({
        fetchReleaseGroupLinks: async (rg) =>
          rg === 'rg'
            ? { spotifyUrl: 'https://open.spotify.com/album/s', youtubeUrl: null }
            : { spotifyUrl: null, youtubeUrl: null },
      }),
    );
    expect(patches).toContainEqual({ kind: 'links', spotifyUrl: 'https://open.spotify.com/album/s', youtubeUrl: null });
  });

  test('wydanie ma oba linki – bez zapytania o grupę', async () => {
    const fetchReleaseGroupLinks = jest.fn();
    await run(
      { ...release, spotifyUrl: 'https://open.spotify.com/album/a', youtubeUrl: 'https://music.youtube.com/b' },
      deps({ fetchReleaseGroupLinks }),
    );
    expect(fetchReleaseGroupLinks).not.toHaveBeenCalled();
  });

  test('link wydania ma pierwszeństwo przed linkiem grupy', () => {
    const album = { ...release, spotifyUrl: 'https://open.spotify.com/album/own' };
    expect(
      applyExtrasPatch(album, {
        kind: 'links',
        spotifyUrl: 'https://open.spotify.com/album/group',
        youtubeUrl: 'https://music.youtube.com/g',
      }),
    ).toMatchObject({ spotifyUrl: 'https://open.spotify.com/album/own', youtubeUrl: 'https://music.youtube.com/g' });
  });

  test('błąd zapytania – bez łatki', async () => {
    const { patches } = await run(
      release,
      deps({
        fetchReleaseGroupLinks: async () => {
          throw new Error('MB');
        },
      }),
    );
    expect(patches.filter((p) => p.kind === 'links')).toEqual([]);
  });
});

describe('applyExtrasPatch', () => {
  test('ustawia okładkę i zdjęcie płyty bez mutowania wejścia', () => {
    const input = structuredClone(release);
    const withCover = applyExtrasPatch(input, { kind: 'cover', path: '/c.jpg' });
    const withDisc = applyExtrasPatch(withCover, { kind: 'disc', path: '/d.jpg' });
    expect(withDisc).toMatchObject({ coverPath: '/c.jpg', discImagePath: '/d.jpg' });
    expect(input).toEqual(release);
  });

  test('opis artysty trafia do wszystkich wystąpień tego mbid', () => {
    const album: NewAlbum = {
      ...release,
      artists: [{ artist: { mbid: 'a1', name: 'X' } }, { artist: { mbid: 'a1', name: 'X' } }],
    };
    const out = applyExtrasPatch(album, {
      kind: 'artist',
      mbid: 'a1',
      bio: 'Opis',
      bioLang: 'pl',
      bioSourceUrl: 'u',
      imagePath: '/a.jpg',
    });
    for (const c of out.artists) {
      expect(c.artist).toMatchObject({ name: 'X', bio: 'Opis', bioLang: 'pl', bioSourceUrl: 'u', imagePath: '/a.jpg' });
    }
    expect(album.artists[0].artist.bio).toBeUndefined();
  });
});
