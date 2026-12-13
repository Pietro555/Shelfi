import type { NewAlbum } from '@/shelf/types';

import { previewFilePaths } from '../previewFiles';

const album = (over: Partial<NewAlbum> = {}): NewAlbum => ({
  source: 'MUSICBRAINZ',
  title: 'T',
  artists: [{ artist: { name: 'A', imagePath: 'file:///a.jpg' } }, { artist: { name: 'B' } }],
  tracks: [],
  ...over,
});

test('pliki podglądu: okładka, zdjęcie płyty i zdjęcia artystów', () => {
  expect(previewFilePaths(album({ coverPath: 'file:///c.jpg', discImagePath: 'file:///d.jpg' }))).toBe(
    'file:///c.jpg\nfile:///d.jpg\nfile:///a.jpg',
  );
});

test('brak plików → null', () => {
  expect(previewFilePaths(album({ artists: [{ artist: { name: 'A' } }] }))).toBeNull();
});
