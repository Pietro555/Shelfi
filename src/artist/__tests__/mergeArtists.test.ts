import { sql } from 'drizzle-orm';

import { artists } from '@/db/schema';
import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';
import { addAlbum, getAlbum, listShelf } from '@/shelf/repository';
import type { NewAlbum } from '@/shelf/types';

import { findMergeSources, listMergeTargets, mergeArtists } from '../mergeArtists';

const album = (
  title: string,
  artist: { mbid?: string | null; name: string; imagePath?: string | null; bio?: string | null },
  extra: Partial<NewAlbum> = {},
): NewAlbum => ({
  source: artist.mbid ? 'MUSICBRAINZ' : 'MANUAL',
  title,
  artists: [{ artist }],
  tracks: [],
  ...extra,
});

const artistCount = (db: ShelfDb) => db.get<{ n: number }>(sql`SELECT count(*) AS n FROM artists`)!.n;

let db: ShelfDb;
beforeEach(() => {
  db = createTestDb();
});

describe('findMergeSources', () => {
  test('ręczni artyści (bez MusicBrainz) o nazwie ekranu', () => {
    addAlbum(db, album('Live', { name: 'Linkin Prak' }));
    addAlbum(db, album('Meteora', { mbid: 'lp', name: 'Linkin Park' }));
    expect(findMergeSources(db, 'linkin prak').map((a) => a.name)).toEqual(['Linkin Prak']);
    expect(findMergeSources(db, 'Linkin Park')).toEqual([]);
  });

  test('stare duplikaty o tej samej nazwie są zwracane razem', () => {
    const now = Date.now();
    db.insert(artists).values({ id: 'a1', name: 'Kult', updatedAt: now }).run();
    db.insert(artists).values({ id: 'a2', name: 'KULT', updatedAt: now }).run();
    expect(
      findMergeSources(db, 'Kult')
        .map((a) => a.id)
        .sort(),
    ).toEqual(['a1', 'a2']);
  });
});

describe('listMergeTargets', () => {
  test('pozostali artyści z liczbą płyt; podobne nazwy na górze, potem alfabetycznie', () => {
    addAlbum(db, album('Live', { name: 'Linkin Prak' }));
    addAlbum(db, album('Abbey Road', { mbid: 'b', name: 'The Beatles' }));
    addAlbum(db, album('Meteora', { mbid: 'lp', name: 'Linkin Park' }));
    addAlbum(db, album('Hybrid Theory', { mbid: 'lp', name: 'Linkin Park' }));
    addAlbum(db, album('Kazik', { mbid: 'k', name: 'Kazik' }));
    const sources = findMergeSources(db, 'Linkin Prak');
    const targets = listMergeTargets(db, sources, '');
    expect(targets.map((t) => [t.name, t.albumCount])).toEqual([
      ['Linkin Park', 2],
      ['Kazik', 1],
      ['The Beatles', 1],
    ]);
  });

  test('filtr po fragmencie nazwy, bez wielkości liter i ogonków', () => {
    addAlbum(db, album('X', { name: 'Zrodlo' }));
    addAlbum(db, album('A', { mbid: 'm', name: 'Myslovitz' }));
    addAlbum(db, album('B', { mbid: 'k', name: 'Kult' }));
    const targets = listMergeTargets(db, findMergeSources(db, 'Zrodlo'), 'MYSŁ');
    expect(targets.map((t) => t.name)).toEqual(['Myslovitz']);
  });
});

describe('mergeArtists', () => {
  test('płyty przechodzą do wybranego artysty, duplikat znika', () => {
    const live = addAlbum(db, album('Live', { name: 'Linkin Prak' }));
    addAlbum(db, album('Meteora', { mbid: 'lp', name: 'Linkin Park' }));
    const target = listMergeTargets(db, findMergeSources(db, 'Linkin Prak'), '')[0];
    mergeArtists(db, findMergeSources(db, 'Linkin Prak'), target.id);
    expect(artistCount(db)).toBe(1);
    expect(getAlbum(db, live)?.artists[0]).toMatchObject({ name: 'Linkin Park', mbid: 'lp' });
    expect(listShelf(db).map((i) => i.artistCredit)).toEqual(['Linkin Park', 'Linkin Park']);
  });

  test('zdjęcie i opis duplikatu przechodzą, gdy wybrany artysta ich nie ma', () => {
    addAlbum(db, album('Live', { name: 'Linkin Prak', imagePath: 'file:///p.jpg', bio: 'Opis' }));
    addAlbum(db, album('Meteora', { mbid: 'lp', name: 'Linkin Park' }));
    const sources = findMergeSources(db, 'Linkin Prak');
    const target = listMergeTargets(db, sources, '')[0];
    expect(mergeArtists(db, sources, target.id)).toEqual([]);
    const merged = getAlbum(db, listShelf(db)[0].id)!.artists[0];
    expect(merged.imagePath).toBe('file:///p.jpg');
    expect(getAlbum(db, listShelf(db)[0].id)?.artists[0].bio).toBe('Opis');
  });

  test('zdjęcie duplikatu do usunięcia, gdy wybrany artysta ma własne', () => {
    addAlbum(db, album('Live', { name: 'Linkin Prak', imagePath: 'file:///dup.jpg', bio: 'Stary' }));
    addAlbum(db, album('Meteora', { mbid: 'lp', name: 'Linkin Park', imagePath: 'file:///lp.jpg', bio: 'Nowy' }));
    const sources = findMergeSources(db, 'Linkin Prak');
    const target = listMergeTargets(db, sources, '')[0];
    expect(mergeArtists(db, sources, target.id)).toEqual(['file:///dup.jpg']);
    const merged = getAlbum(db, listShelf(db)[0].id)!.artists[0];
    expect(merged.imagePath).toBe('file:///lp.jpg');
    expect(merged.bio).toBe('Nowy');
  });

  test('nie łączy artysty z samym sobą', () => {
    addAlbum(db, album('Live', { name: 'Kult' }));
    const sources = findMergeSources(db, 'Kult');
    expect(() => mergeArtists(db, sources, sources[0].id)).toThrow();
    expect(artistCount(db)).toBe(1);
  });
});
