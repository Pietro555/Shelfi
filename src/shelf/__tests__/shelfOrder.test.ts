import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';

import { compareManual } from '../filterShelf';
import { addAlbum, listShelf } from '../repository';
import { moveAlbums, reorderIds } from '../shelfOrder';
import type { NewAlbum, ShelfItem } from '../types';

function album(title: string, artist: string, overrides: Partial<NewAlbum> = {}): NewAlbum {
  return {
    source: 'MANUAL',
    title,
    artists: [{ artist: { name: artist } }],
    tracks: [],
    ...overrides,
  };
}

const item = (id: string, artistCredit: string, shelfOrder: number | null = null): ShelfItem => ({
  id,
  title: id,
  artistCredit,
  year: null,
  coverPath: null,
  format: 'CD',
  addedAt: 0,
  artistImagePath: null,
  shelfOrder,
});

describe('compareManual', () => {
  test('ustawione płyty wg miejsca, nieustawione za nimi wg artysty', () => {
    const items = [item('a', 'Abba'), item('z', 'ZZ Top', 2), item('m', 'Metallica', 1), item('b', 'Beatles')];
    expect(items.sort(compareManual).map((i) => i.id)).toEqual(['m', 'z', 'a', 'b']);
  });
});

describe('reorderIds', () => {
  test('przesuwa wybrane przed cel, zachowując ich kolejność', () => {
    expect(reorderIds(['a', 'b', 'c', 'd', 'e'], new Set(['d', 'b']), 'a')).toEqual(['b', 'd', 'a', 'c', 'e']);
  });

  test('cel null = na koniec', () => {
    expect(reorderIds(['a', 'b', 'c'], new Set(['a']), null)).toEqual(['b', 'c', 'a']);
  });

  test('cel wśród przesuwanych: stają przed najbliższą nieprzesuwaną płytą za nim', () => {
    expect(reorderIds(['a', 'b', 'c', 'd'], new Set(['b', 'c']), 'c')).toEqual(['a', 'b', 'c', 'd']);
    expect(reorderIds(['a', 'b', 'c'], new Set(['b', 'c']), 'c')).toEqual(['a', 'b', 'c']);
  });
});

describe('moveAlbums i miejsce nowych płyt', () => {
  let db: ShelfDb;
  beforeEach(() => {
    db = createTestDb();
  });
  const manualOrder = () =>
    listShelf(db)
      .sort(compareManual)
      .map((i) => i.title);

  test('bez ustawionej kolejności nowa płyta nie dostaje miejsca', () => {
    addAlbum(db, album('X', 'Abba'));
    expect(listShelf(db)[0].shelfOrder).toBeNull();
  });

  test('pierwsze przesunięcie zapisuje całą kolejność, kolejne płyty trafiają na koniec', () => {
    const abba = addAlbum(db, album('Arrival', 'Abba'));
    addAlbum(db, album('Help', 'Beatles'));
    addAlbum(db, album('Ride', 'Metallica'));
    moveAlbums(db, [abba], null);
    expect(manualOrder()).toEqual(['Help', 'Ride', 'Arrival']);
    expect(listShelf(db).every((i) => i.shelfOrder != null)).toBe(true);

    addAlbum(db, album('Aaa', 'Aaa'));
    expect(manualOrder()).toEqual(['Help', 'Ride', 'Arrival', 'Aaa']);
  });

  test('przesunięcie przed wskazaną płytę', () => {
    addAlbum(db, album('Arrival', 'Abba'));
    const help = addAlbum(db, album('Help', 'Beatles'));
    const ride = addAlbum(db, album('Ride', 'Metallica'));
    moveAlbums(db, [ride], help);
    expect(manualOrder()).toEqual(['Arrival', 'Ride', 'Help']);
  });

  test('zwraca liczbę przesuniętych, nieznane id są pomijane', () => {
    const abba = addAlbum(db, album('Arrival', 'Abba'));
    expect(moveAlbums(db, [abba, 'brak'], null)).toBe(1);
  });
});
