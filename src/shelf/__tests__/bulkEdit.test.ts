import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';

import { applyGenreChange, changeAlbumsGenres, deleteAlbums, setAlbumsFormat } from '../bulkEdit';
import { addAlbum, getAlbum } from '../repository';
import type { NewAlbum } from '../types';

function album(overrides: Partial<NewAlbum> = {}): NewAlbum {
  return {
    mbid: null,
    source: 'MANUAL',
    title: 'Płyta',
    artists: [{ artist: { name: 'Artysta' } }],
    tracks: [{ position: 1, title: 'Utwór' }],
    ...overrides,
  };
}

let db: ShelfDb;
beforeEach(() => {
  db = createTestDb();
});

describe('applyGenreChange', () => {
  test('dodaje bez powtórzeń (wielkość liter bez znaczenia)', () => {
    expect(applyGenreChange(['Rock'], { add: ['rock', 'Pop'] })).toEqual(['Rock', 'Pop']);
  });

  test('dodawanie nie przekracza 3 gatunków', () => {
    expect(applyGenreChange(['a', 'b'], { add: ['c', 'd'] })).toEqual(['a', 'b', 'c']);
  });

  test('dodawanie do płyty bez sprawdzonych gatunków (null)', () => {
    expect(applyGenreChange(null, { add: ['Jazz'] })).toEqual(['Jazz']);
  });

  test('zastąpienie ustawia dokładnie podane, maks. 3', () => {
    expect(applyGenreChange(['Rock'], { replace: ['a', 'b', 'c', 'd'] })).toEqual(['a', 'b', 'c']);
    expect(applyGenreChange(['Rock'], { replace: [] })).toEqual([]);
  });

  test('usuwa gatunek bez względu na wielkość liter', () => {
    expect(applyGenreChange(['Rock', 'Pop'], { remove: 'rock' })).toEqual(['Pop']);
    expect(applyGenreChange(null, { remove: 'rock' })).toBeNull();
  });
});

describe('setAlbumsFormat', () => {
  test('zmienia format i pomija płyty, które już go mają', () => {
    const a = addAlbum(db, album({ format: 'CD' }));
    const b = addAlbum(db, album({ title: 'B', format: 'VINYL' }));
    expect(setAlbumsFormat(db, [a, b], 'VINYL', 123)).toBe(1);
    expect(getAlbum(db, a)?.format).toBe('VINYL');
    expect(getAlbum(db, a)?.updatedAt).toBe(123);
    expect(getAlbum(db, b)?.format).toBe('VINYL');
  });

  test('zmiana z winyla na CD kasuje obroty, kolor i strony (jak formularz edycji)', () => {
    const id = addAlbum(
      db,
      album({
        format: 'VINYL',
        speed: 45,
        speedGuessed: true,
        discColor: 'red',
        tracks: [
          { side: 'A', position: 1, title: 'A1' },
          { side: 'B', position: 1, title: 'B1' },
        ],
      }),
    );
    expect(setAlbumsFormat(db, [id], 'CD')).toBe(1);
    const after = getAlbum(db, id)!;
    expect(after.format).toBe('CD');
    expect(after.speed).toBeNull();
    expect(after.speedGuessed).toBe(false);
    expect(after.discColor).toBeNull();
    expect(after.tracks.map((t) => [t.side, t.title])).toEqual([
      [null, 'A1'],
      [null, 'B1'],
    ]);
  });

  test('zmiana na winyl zostawia utwory bez zmian', () => {
    const id = addAlbum(db, album({ format: 'OTHER' }));
    setAlbumsFormat(db, [id], 'VINYL');
    expect(getAlbum(db, id)?.format).toBe('VINYL');
    expect(getAlbum(db, id)?.speed).toBeNull();
  });

  test('nieistniejące id są ignorowane', () => {
    expect(setAlbumsFormat(db, ['brak'], 'CD')).toBe(0);
  });
});

describe('changeAlbumsGenres', () => {
  test('dodaje gatunek i liczy płyty z kompletem 3 gatunków jako pominięte', () => {
    const a = addAlbum(db, album({ genres: ['Rock'] }));
    const full = addAlbum(db, album({ title: 'F', genres: ['a', 'b', 'c'] }));
    const has = addAlbum(db, album({ title: 'H', genres: ['Jazz'] }));
    expect(changeAlbumsGenres(db, [a, full, has], { add: ['Jazz'] }, 5)).toEqual({ changed: 1, full: 1 });
    expect(getAlbum(db, a)?.genres).toEqual(['Rock', 'Jazz']);
    expect(getAlbum(db, a)?.updatedAt).toBe(5);
    expect(getAlbum(db, full)?.genres).toEqual(['a', 'b', 'c']);
  });

  test('zastępuje i usuwa gatunki', () => {
    const a = addAlbum(db, album({ genres: ['Rock', 'Pop'] }));
    const b = addAlbum(db, album({ title: 'B', genres: null }));
    expect(changeAlbumsGenres(db, [a, b], { remove: 'pop' })).toEqual({ changed: 1, full: 0 });
    expect(getAlbum(db, a)?.genres).toEqual(['Rock']);
    expect(changeAlbumsGenres(db, [a, b], { replace: ['Blues'] })).toEqual({ changed: 2, full: 0 });
    expect(getAlbum(db, b)?.genres).toEqual(['Blues']);
  });
});

describe('deleteAlbums', () => {
  test('usuwa płyty i zwraca pliki do skasowania: okładki, zdjęcia płyt, zdjęcia osieroconych artystów', () => {
    const a = addAlbum(
      db,
      album({
        coverPath: 'a.jpg',
        discImagePath: 'a-disc.png',
        artists: [{ artist: { name: 'Sam', imagePath: 's.jpg' } }],
      }),
    );
    const b = addAlbum(
      db,
      album({ title: 'B', coverPath: 'b.jpg', artists: [{ artist: { name: 'Wspólny', imagePath: 'w.jpg' } }] }),
    );
    addAlbum(db, album({ title: 'C', artists: [{ artist: { name: 'Wspólny' } }] }));
    expect(deleteAlbums(db, [a, b, 'brak']).sort()).toEqual(['a-disc.png', 'a.jpg', 'b.jpg', 's.jpg']);
    expect(getAlbum(db, a)).toBeNull();
    expect(getAlbum(db, b)).toBeNull();
  });
});
