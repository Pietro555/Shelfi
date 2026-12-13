import { listenLinks } from '../listenLinks';

const album = { title: 'Abbey Road', artistCredit: 'The Beatles', spotifyUrl: null, youtubeUrl: null };

test('bez linków bezpośrednich – wyszukiwanie „artysta tytuł” w Spotify i YouTube Music', () => {
  expect(listenLinks(album)).toEqual({
    spotify: 'https://open.spotify.com/search/The%20Beatles%20Abbey%20Road',
    youtube: 'https://music.youtube.com/search?q=The%20Beatles%20Abbey%20Road',
  });
});

test('link bezpośredni ma pierwszeństwo', () => {
  expect(
    listenLinks({
      ...album,
      spotifyUrl: 'https://open.spotify.com/album/a',
      youtubeUrl: 'https://music.youtube.com/playlist?list=b',
    }),
  ).toEqual({ spotify: 'https://open.spotify.com/album/a', youtube: 'https://music.youtube.com/playlist?list=b' });
});

test('znaki specjalne w tytule są kodowane', () => {
  expect(listenLinks({ ...album, title: 'AC/DC & Co?', artistCredit: 'X' }).youtube).toBe(
    'https://music.youtube.com/search?q=X%20AC%2FDC%20%26%20Co%3F',
  );
});
