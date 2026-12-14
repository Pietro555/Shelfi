import { albums } from '@/db/schema';
import { createTestDb } from '@/db/testing/testDb';
import { addAlbum, listShelf, updateAlbum } from '@/shelf/repository';

import { fillSpineColors } from '../fillSpineColors';

const base = { source: 'MANUAL' as const, tracks: [], artists: [{ artist: { name: 'X' } }] };

function colors(db: ReturnType<typeof createTestDb>) {
  return Object.fromEntries(listShelf(db).map((i) => [i.title, i.spineColor]));
}

test('liczy kolor płytom z okładką bez koloru; błąd i brak wyniku zapisuje jako ""', async () => {
  const db = createTestDb();
  addAlbum(db, { ...base, title: 'A', coverPath: 'file:///a.jpg' });
  addAlbum(db, { ...base, title: 'B', coverPath: 'file:///b.jpg' });
  addAlbum(db, { ...base, title: 'C', coverPath: 'file:///c.jpg' });
  addAlbum(db, { ...base, title: 'Bez okładki' });
  addAlbum(db, { ...base, title: 'Gotowa', coverPath: 'file:///d.jpg', spineColor: '#123456' });

  const asked: string[] = [];
  const n = await fillSpineColors(db, async (path) => {
    asked.push(path);
    if (path.endsWith('a.jpg')) return '#aa0000';
    if (path.endsWith('b.jpg')) return null;
    throw new Error('zły plik');
  });

  expect(n).toBe(3);
  expect(asked).toEqual(['file:///a.jpg', 'file:///b.jpg', 'file:///c.jpg']);
  expect(colors(db)).toEqual({ A: '#aa0000', B: '', C: '', 'Bez okładki': null, Gotowa: '#123456' });
  expect(db.select({ u: albums.updatedAt }).from(albums).all().every((r) => r.u === null)).toBe(true);
});

test('okładka zmieniona w trakcie liczenia – kolor starej nie jest zapisywany', async () => {
  const db = createTestDb();
  const id = addAlbum(db, { ...base, title: 'A', coverPath: 'file:///a.jpg' });
  await fillSpineColors(db, async () => {
    updateAlbum(db, id, { title: 'A', year: null, label: null, notes: null, format: 'CD', coverPath: 'file:///n.jpg' });
    return '#aa0000';
  });
  expect(colors(db)).toEqual({ A: null });
});

test('nowa okładka w edycji kasuje kolor do ponownego policzenia', () => {
  const db = createTestDb();
  const id = addAlbum(db, { ...base, title: 'A', coverPath: 'file:///a.jpg', spineColor: '#aa0000' });
  updateAlbum(db, id, { title: 'A', year: null, label: null, notes: null, format: 'CD' });
  expect(colors(db)).toEqual({ A: '#aa0000' });
  updateAlbum(db, id, { title: 'A', year: null, label: null, notes: null, format: 'CD', coverPath: 'file:///n.jpg' });
  expect(colors(db)).toEqual({ A: null });
});
