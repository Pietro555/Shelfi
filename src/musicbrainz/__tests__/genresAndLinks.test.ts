import { topGenres } from '../genres';
import { mapRelease } from '../mapRelease';
import { streamingLinks } from '../streamingLinks';

describe('topGenres', () => {
  test('maks. 3, malejąco wg głosów, remis alfabetycznie', () => {
    expect(
      topGenres([
        { name: 'rock', count: 5 },
        { name: 'pop', count: 1 },
        { name: 'art rock', count: 5 },
        { name: 'progressive rock', count: 9 },
      ]),
    ).toEqual(['progressive rock', 'art rock', 'rock']);
  });

  test('brak, pusta lista i gatunki bez nazwy', () => {
    expect(topGenres(undefined)).toEqual([]);
    expect(topGenres([{ count: 3 }, { name: '  ', count: 2 }])).toEqual([]);
  });

  test('brak liczby głosów = 0', () => {
    expect(topGenres([{ name: 'b' }, { name: 'a', count: 1 }])).toEqual(['a', 'b']);
  });
});

describe('streamingLinks', () => {
  test('album Spotify i YouTube Music z relacji URL', () => {
    expect(
      streamingLinks([
        { type: 'purchase for download', url: { resource: 'https://itunes.apple.com/x' } },
        { type: 'streaming', url: { resource: 'https://open.spotify.com/album/abc' } },
        { type: 'free streaming', url: { resource: 'https://music.youtube.com/playlist?list=OLAK' } },
      ]),
    ).toEqual({
      spotifyUrl: 'https://open.spotify.com/album/abc',
      youtubeUrl: 'https://music.youtube.com/playlist?list=OLAK',
    });
  });

  test('YouTube Music ma pierwszeństwo przed zwykłym YouTube; http → https', () => {
    expect(
      streamingLinks([
        { type: 'free streaming', url: { resource: 'http://www.youtube.com/playlist?list=PL1' } },
        { type: 'free streaming', url: { resource: 'https://music.youtube.com/playlist?list=OLAK' } },
      ]).youtubeUrl,
    ).toBe('https://music.youtube.com/playlist?list=OLAK');
    expect(
      streamingLinks([{ type: 'free streaming', url: { resource: 'http://www.youtube.com/playlist?list=PL1' } }])
        .youtubeUrl,
    ).toBe('https://www.youtube.com/playlist?list=PL1');
  });

  test('link do utworu Spotify (nie albumu) i brak relacji → null', () => {
    expect(
      streamingLinks([{ type: 'streaming', url: { resource: 'https://open.spotify.com/track/t' } }]).spotifyUrl,
    ).toBeNull();
    expect(streamingLinks(undefined)).toEqual({ spotifyUrl: null, youtubeUrl: null });
  });
});

describe('mapRelease – gatunki i linki', () => {
  const base = { id: 'r', title: 'T', media: [] };

  test('gatunki wydania i linki do odsłuchu', () => {
    const album = mapRelease({
      ...base,
      genres: [{ name: 'jazz', count: 2 }],
      relations: [{ type: 'streaming', url: { resource: 'https://open.spotify.com/album/s' } }],
    });
    expect(album).toMatchObject({ genres: ['jazz'], spotifyUrl: 'https://open.spotify.com/album/s', youtubeUrl: null });
  });

  test('wydanie bez gatunków → null (do uzupełnienia z grupy wydań)', () => {
    expect(mapRelease(base).genres).toBeNull();
  });
});
