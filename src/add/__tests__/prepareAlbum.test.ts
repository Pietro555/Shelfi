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
      return { bio: 'Opis', bioLang: 'pl', bioSourceUrl: 'u', imageUrl: null };
    },
    downloadCover: async (urls) => {
      expect(urls[0]).toContain('/release/rel/');
      return '/covers/c.jpg';
    },
    downloadArtistImage: async () => null,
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
    downloadArtistImage: async () => null,
  });
  expect(album.coverPath).toBeNull();
  expect(album.artists[0].artist.bio ?? null).toBeNull();
  expect(album.title).toBe('Bridge');
});

test('pobiera zdjęcie artysty i ustawia imagePath', async () => {
  const urls: string[] = [];
  const album = await prepareAlbum('rel', {
    mb: mb(),
    fetchBio: async () => ({ bio: 'Opis', bioLang: 'pl', bioSourceUrl: 'u', imageUrl: 'https://img/a1.jpg' }),
    downloadCover: async () => null,
    downloadArtistImage: async (url) => {
      urls.push(url);
      return '/artists/a1.jpg';
    },
  });
  expect(urls).toEqual(['https://img/a1.jpg']);
  expect(album.artists[0].artist.imagePath).toBe('/artists/a1.jpg');
});

test('błąd pobierania zdjęcia artysty nie blokuje albumu', async () => {
  const album = await prepareAlbum('rel', {
    mb: mb(),
    fetchBio: async () => ({ bio: 'Opis', bioLang: 'pl', bioSourceUrl: 'u', imageUrl: 'https://img/a1.jpg' }),
    downloadCover: async () => null,
    downloadArtistImage: async () => {
      throw new Error('sieć');
    },
  });
  expect(album.artists[0].artist.imagePath ?? null).toBeNull();
  expect(album.artists[0].artist.bio).toBe('Opis');
});

test('prepareAlbum pobiera zdjęcie płyty, a jego błąd nie blokuje dodania', async () => {
  const base = {
    mb: mb(),
    fetchBio: async () => null,
    downloadCover: async () => null,
    downloadArtistImage: async () => null,
  };
  const ok = await prepareAlbum('rel', {
    ...base,
    findDiscImage: async (mbid) => (mbid === 'rel' ? 'https://ia/m.jpg' : null),
    downloadDiscImage: async (url) => (url === 'https://ia/m.jpg' ? 'file:///disc.jpg' : null),
  });
  expect(ok.discImagePath).toBe('file:///disc.jpg');

  const failed = await prepareAlbum('rel', {
    ...base,
    findDiscImage: async () => 'https://ia/m.jpg',
    downloadDiscImage: async () => {
      throw new Error('offline');
    },
  });
  expect(failed.discImagePath).toBeNull();
});

test('okładka i zdjęcie płyty pobierają się równolegle (podgląd nie czeka dwa razy)', async () => {
  let discStarted = false;
  const album = await prepareAlbum('rel', {
    mb: mb(),
    fetchBio: async () => null,
    downloadArtistImage: async () => null,
    downloadCover: async () => {
      await Promise.resolve();
      return discStarted ? '/c.jpg' : 'po-kolei';
    },
    findDiscImage: async () => {
      discStarted = true;
      return null;
    },
    downloadDiscImage: async () => null,
  });
  expect(album.coverPath).toBe('/c.jpg');
});
