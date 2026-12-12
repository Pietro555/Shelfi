import type { MusicBrainzClient } from '@/musicbrainz/client';
import type { NewAlbum } from '@/shelf/types';

import { prepareAlbum } from '../prepareAlbum';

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

function mb(): MusicBrainzClient {
  return {
    getRelease: async () => structuredClone(release),
  } as unknown as MusicBrainzClient;
}

test('prepareAlbum uzupełnia bio artystów z mbid i coverPath', async () => {
  const bioCalls: string[] = [];
  const album = await prepareAlbum('rel', {
    mb: mb(),
    fetchBio: async (id) => {
      bioCalls.push(id);
      return { bio: 'Opis', bioLang: 'pl', bioSourceUrl: 'u' };
    },
    downloadCover: async (urls) => {
      expect(urls[0]).toContain('/release/rel/');
      return '/covers/c.jpg';
    },
  });
  expect(bioCalls).toEqual(['a1']);
  expect(album.coverPath).toBe('/covers/c.jpg');
  expect(album.artists[0].artist).toMatchObject({
    bio: 'Opis',
    bioLang: 'pl',
    bioSourceUrl: 'u',
  });
  expect(album.artists[1].artist.bio).toBeUndefined();
});

test('prepareAlbum bez okładki i bez bio zwraca album z nullami', async () => {
  const album = await prepareAlbum('rel', {
    mb: mb(),
    fetchBio: async () => null,
    downloadCover: async () => null,
  });
  expect(album.coverPath).toBeNull();
  expect(album.artists[0].artist.bio ?? null).toBeNull();
  expect(album.title).toBe('Bridge');
});
