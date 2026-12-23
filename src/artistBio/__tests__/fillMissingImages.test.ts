import { createTestDb } from '@/db/testing/testDb';
import { addAlbum, getAlbum, listShelf } from '@/shelf/repository';

import { fillMissingArtistImages } from '../fillMissingImages';

function seed() {
  const db = createTestDb();
  const base = { source: 'MUSICBRAINZ' as const, tracks: [] };
  addAlbum(db, {
    ...base,
    title: 'A',
    artists: [{ artist: { mbid: 'm1', name: 'Ma zdjęcie', imagePath: '/old.jpg' } }],
  });
  addAlbum(db, { ...base, title: 'B', artists: [{ artist: { mbid: 'm2', name: 'Bez zdjęcia' } }] });
  addAlbum(db, { ...base, title: 'C', artists: [{ artist: { mbid: 'm3', name: 'Bez artykułu' } }] });
  addAlbum(db, { ...base, source: 'MANUAL', title: 'D', artists: [{ artist: { name: 'Ręczny' } }] });
  return db;
}

const bioWith = (imageUrl: string | null) => ({ bio: 'x', bioLang: 'pl' as const, bioSourceUrl: 'u', imageUrl });

test('uzupełnia tylko artystów z mbid i bez zdjęcia; raportuje wynik', async () => {
  const db = seed();
  const asked: string[] = [];
  const report = await fillMissingArtistImages(db, {
    fetchBio: async (mbid) => {
      asked.push(mbid);
      return mbid === 'm2' ? bioWith('https://img/m2.jpg') : null;
    },
    download: async (url) => (url === 'https://img/m2.jpg' ? '/new-m2.jpg' : null),
  });

  expect(report).toEqual({ missing: 2, filled: 1, noImage: 1, failed: 0, lastError: null });
  expect(asked.sort()).toEqual(['m2', 'm3']);
  const byTitle = Object.fromEntries(listShelf(db).map((i) => [i.title, i.artistImagePath]));
  expect(byTitle).toEqual({ A: '/old.jpg', B: '/new-m2.jpg', C: null, D: null });
});

test('nieudane pobranie jest liczone osobno z przyczyną', async () => {
  const db = seed();
  const report = await fillMissingArtistImages(db, {
    fetchBio: async () => bioWith('https://img/x.jpg'),
    download: async () => {
      throw new Error('UnableToDownload: HTTP 403');
    },
  });
  expect(report).toEqual({ missing: 2, filled: 0, noImage: 0, failed: 2, lastError: 'UnableToDownload: HTTP 403' });
});

test('przy okazji zapisuje brakujący opis artysty, także gdy artykuł nie ma zdjęcia', async () => {
  const db = seed();
  const report = await fillMissingArtistImages(db, {
    fetchBio: async (mbid) => (mbid === 'm2' ? bioWith(null) : null),
    download: async () => null,
  });
  expect(report).toMatchObject({ noImage: 2, failed: 0 });
  const id = listShelf(db).find((i) => i.title === 'B')!.id;
  expect(getAlbum(db, id)!.artists[0]).toMatchObject({ bio: 'x', bioLang: 'pl', bioSourceUrl: 'u' });
});

test('błąd pobrania opisu liczy się jako nieudany i nie przerywa pozostałych', async () => {
  const db = seed();
  const report = await fillMissingArtistImages(db, {
    fetchBio: async (mbid) => {
      if (mbid === 'm2') throw new Error('503');
      return bioWith('https://img/x.jpg');
    },
    download: async () => '/x.jpg',
  });
  expect(report).toEqual({ missing: 2, filled: 1, noImage: 0, failed: 1, lastError: '503' });
});
