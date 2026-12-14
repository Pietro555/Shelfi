import type { ShelfDb } from '@/db/types';

import { addAlbum } from './repository';
import { DuplicateAlbumError, type NewAlbum } from './types';

/** Przykładowe płyty do testów ręcznych, zanim powstanie wyszukiwanie (tylko tryb deweloperski). */
export const sampleAlbums: NewAlbum[] = [
  {
    mbid: 'sample-abbey-road',
    source: 'MUSICBRAINZ',
    title: 'Abbey Road',
    year: 1969,
    label: 'Apple',
    catalogNumber: 'PCS 7088',
    country: 'GB',
    genres: ['rock', 'pop'],
    artists: [
      {
        artist: {
          mbid: 'sample-the-beatles',
          name: 'The Beatles',
          bio: 'Brytyjski zespół rockowy z Liverpoolu, założony w 1960 roku.',
          bioLang: 'pl',
        },
      },
    ],
    tracks: [
      { position: 1, title: 'Come Together', lengthMs: 259000 },
      { position: 2, title: 'Something', lengthMs: 182000 },
      { position: 3, title: "Maxwell's Silver Hammer", lengthMs: 207000 },
      { position: 4, title: 'Oh! Darling', lengthMs: 206000 },
    ],
  },
  {
    mbid: 'sample-the-wall',
    source: 'MUSICBRAINZ',
    title: 'The Wall',
    format: 'VINYL',
    discColor: 'red',
    speed: 33,
    speedGuessed: true,
    year: 1979,
    label: 'Harvest',
    genres: ['progressive rock', 'rock'],
    artists: [{ artist: { mbid: 'sample-pink-floyd', name: 'Pink Floyd' } }],
    tracks: [
      { discNo: 1, side: 'A', position: 1, title: 'In the Flesh?', lengthMs: 199000 },
      { discNo: 1, side: 'B', position: 2, title: 'The Thin Ice', lengthMs: 147000 },
      { discNo: 2, side: 'C', position: 1, title: 'Hey You', lengthMs: 280000 },
      {
        discNo: 2,
        side: 'C',
        position: 2,
        title: 'Is There Anybody Out There?',
        lengthMs: 160000,
      },
      { discNo: 2, side: 'D', position: 3, title: 'Comfortably Numb', lengthMs: 383000 },
    ],
  },
  {
    mbid: null,
    source: 'MANUAL',
    title: 'Demo z piwnicy',
    year: 2024,
    notes: 'Płyta dodana ręcznie, bez okładki.',
    artists: [{ artist: { name: 'Zespół Znajomych' } }],
    tracks: [
      { position: 1, title: 'Pierwsza próba' },
      { position: 2, title: 'Druga próba' },
    ],
  },
];

/** Dodaje brakujące przykładowe płyty. Zwraca liczbę dodanych. */
export function seedSampleData(db: ShelfDb): number {
  const existingTitles = new Set(
    db.query.albums
      .findMany({ columns: { title: true, source: true } })
      .sync()
      .filter((a) => a.source === 'MANUAL')
      .map((a) => a.title),
  );
  let added = 0;
  for (const album of sampleAlbums) {
    if (album.source === 'MANUAL' && existingTitles.has(album.title)) {
      continue;
    }
    try {
      addAlbum(db, album);
      added++;
    } catch (e) {
      if (!(e instanceof DuplicateAlbumError)) {
        throw e;
      }
    }
  }
  return added;
}
