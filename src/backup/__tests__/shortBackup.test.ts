import { encode } from 'jpeg-js';

import { createTestDb } from '@/db/testing/testDb';
import { addAlbum } from '@/shelf/repository';

import { exportBackup } from '../exportBackup';
import { isOwnCover, jpegSize } from '../ownCover';

const jpeg = (width: number, height: number) =>
  Buffer.from(encode({ width, height, data: Buffer.alloc(width * height * 4, 90) }, 50).data).toString('base64');
const small = jpeg(500, 480);
const large = jpeg(640, 600);

test('wymiary z nagłówka JPEG, także za dużym blokiem EXIF', () => {
  expect(jpegSize(small)).toEqual({ width: 500, height: 480 });
  const raw = Buffer.from(small, 'base64');
  const exif = Buffer.concat([Buffer.from([0xff, 0xe1, 0xff, 0xff]), Buffer.alloc(0xffff - 2, 1)]);
  const withExif = Buffer.concat([raw.subarray(0, 2), exif, raw.subarray(2)]).toString('base64');
  expect(jpegSize(withExif.slice(0, 120_000))).toEqual({ width: 500, height: 480 });
  expect(jpegSize('QkFTRTY0')).toBeNull();
});

test('zdjęcie użytkownika: po nazwie, po rozmiarze, a w razie wątpliwości tak', () => {
  expect(isOwnCover('file:///covers/cover-1.jpg', small)).toBe(false);
  expect(isOwnCover('file:///covers/own-1.jpg', small)).toBe(true);
  expect(isOwnCover('file:///covers/cover-1.jpg', large)).toBe(true);
  expect(isOwnCover('file:///covers/cover-1.jpg', 'QkFTRTY0')).toBe(true);
});

test('skrócona kopia: wszystkie dane, a z obrazów tylko te, których nie da się pobrać', async () => {
  const db = createTestDb();
  const images: Record<string, string> = { 'c/cover-1.jpg': small, 'c/own-2.jpg': small, 'c/cover-3.jpg': small };
  const beatles = { artist: { mbid: 'b', name: 'The Beatles', bio: 'Opis', imagePath: 'c/artist.jpg' } };
  const mb = { source: 'MUSICBRAINZ' as const, artists: [beatles], tracks: [{ position: 1, title: 'Utwór' }] };
  addAlbum(db, {
    ...mb,
    mbid: '1',
    title: 'Z internetu',
    coverPath: 'c/cover-1.jpg',
    discImagePath: 'c/disc.jpg',
    notes: 'n',
  });
  addAlbum(db, { ...mb, mbid: '2', title: 'Moje zdjęcie', coverPath: 'c/own-2.jpg' });
  addAlbum(db, {
    source: 'MANUAL',
    title: 'Ręczna',
    coverPath: 'c/cover-3.jpg',
    artists: [{ artist: { name: 'X' } }],
    tracks: [],
  });

  const backup = await exportBackup(db, async (p) => images[p] ?? 'INNY', new Date(0), 'short');
  expect(backup.images).toBe('own');
  const byTitle = Object.fromEntries(backup.albums.map((a) => [a.title, a]));
  expect(byTitle['Z internetu']).toMatchObject({ cover: null, disc: null, notes: 'n', tracks: [{ title: 'Utwór' }] });
  expect(byTitle['Z internetu'].artists[0].artist).toMatchObject({ bio: 'Opis', image: null });
  expect(byTitle['Moje zdjęcie'].cover).toMatchObject({ base64: small, own: true });
  expect(byTitle['Ręczna'].cover?.base64).toBe(small);

  const full = await exportBackup(db, async (p) => images[p] ?? 'INNY', new Date(0));
  expect(full.images).toBeUndefined();
  expect(full.albums.every((a) => a.cover)).toBe(true);
});
