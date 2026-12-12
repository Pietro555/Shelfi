import { createTestDb } from '@/db/testing/testDb';
import { addAlbum, listShelf } from '@/shelf/repository';

import { fillMissingArtistImages } from '../fillMissingImages';

test('uzupełnia tylko artystów z mbid i bez zdjęcia; liczy sukcesy', async () => {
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

  const asked: string[] = [];
  const n = await fillMissingArtistImages(db, {
    fetchBio: async (mbid) => {
      asked.push(mbid);
      return mbid === 'm2' ? { bio: 'x', bioLang: 'pl', bioSourceUrl: 'u', imageUrl: 'https://img/m2.jpg' } : null;
    },
    download: async (url) => (url === 'https://img/m2.jpg' ? '/new-m2.jpg' : null),
  });

  expect(n).toBe(1);
  expect(asked.sort()).toEqual(['m2', 'm3']);
  const byTitle = Object.fromEntries(listShelf(db).map((i) => [i.title, i.artistImagePath]));
  expect(byTitle).toEqual({ A: '/old.jpg', B: '/new-m2.jpg', C: null, D: null });
});
