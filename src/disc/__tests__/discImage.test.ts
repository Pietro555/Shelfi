import { createTestDb } from '@/db/testing/testDb';
import { addAlbum, getAlbum } from '@/shelf/repository';

import { findDiscImageUrl } from '../discImage';
import { discFillMessage, fillMissingDiscImages } from '../fillMissingDiscImages';

const caa = {
  images: [
    { types: ['Front'], image: 'https://ia/front.jpg', thumbnails: { '500': 'https://ia/front-500.jpg' } },
    {
      types: ['Medium'],
      image: 'https://ia/medium.jpg',
      thumbnails: { '500': 'https://ia/medium-500.jpg', large: 'https://ia/medium-large.jpg' },
    },
  ],
};

describe('findDiscImageUrl', () => {
  test('wybiera obraz Medium w rozmiarze 500 i pyta o konkretne wydanie', async () => {
    const urls: string[] = [];
    const url = await findDiscImageUrl('rel-1', async (u) => {
      urls.push(u);
      return caa;
    });
    expect(urls).toEqual(['https://coverartarchive.org/release/rel-1']);
    expect(url).toBe('https://ia/medium-500.jpg');
  });

  test('bez 500 bierze large, potem pełny obraz', async () => {
    const noThumb = { images: [{ types: ['Medium'], image: 'https://ia/m.jpg', thumbnails: {} }] };
    expect(await findDiscImageUrl('r', async () => noThumb)).toBe('https://ia/m.jpg');
  });

  test('tylko okładka albo brak obrazów (404 → null) → null', async () => {
    expect(await findDiscImageUrl('r', async () => ({ images: [caa.images[0]] }))).toBeNull();
    expect(await findDiscImageUrl('r', async () => null)).toBeNull();
  });

  test('błąd sieci przechodzi dalej (raport pokaże przyczynę)', async () => {
    await expect(
      findDiscImageUrl('r', async () => {
        throw new Error('Network request failed');
      }),
    ).rejects.toThrow('Network request failed');
  });

  test('adres http z CAA zamieniany na https (APK blokuje ruch nieszyfrowany)', async () => {
    const http = { images: [{ types: ['Medium'], thumbnails: { '500': 'http://coverartarchive.org/x-500.jpg' } }] };
    expect(await findDiscImageUrl('r', async () => http)).toBe('https://coverartarchive.org/x-500.jpg');
  });
});

describe('fillMissingDiscImages', () => {
  test('uzupełnia tylko płyty z mbid bez zdjęcia płyty', async () => {
    const db = createTestDb();
    const base = { source: 'MUSICBRAINZ' as const, artists: [{ artist: { name: 'A' } }], tracks: [] };
    const missing = addAlbum(db, { ...base, mbid: 'm1', title: 'Bez' });
    addAlbum(db, { ...base, mbid: 'm2', title: 'Ma', discImagePath: 'file:///ma.jpg' });
    addAlbum(db, { ...base, source: 'MANUAL', title: 'Ręczna' });
    const asked: string[] = [];
    const report = await fillMissingDiscImages(db, {
      findDiscImage: async (mbid) => {
        asked.push(mbid);
        return 'https://ia/m.jpg';
      },
      download: async () => 'file:///nowe.jpg',
    });
    expect(asked).toEqual(['m1']);
    expect(report).toMatchObject({ missing: 1, filled: 1, noImage: 0, failed: 0 });
    expect(getAlbum(db, missing)!.discImagePath).toBe('file:///nowe.jpg');
  });

  test('brak zdjęcia w CAA → noImage, błąd pobrania → failed z przyczyną', async () => {
    const db = createTestDb();
    const base = { source: 'MUSICBRAINZ' as const, artists: [{ artist: { name: 'A' } }], tracks: [] };
    addAlbum(db, { ...base, mbid: 'm1', title: '1' });
    addAlbum(db, { ...base, mbid: 'm2', title: '2' });
    const report = await fillMissingDiscImages(db, {
      findDiscImage: async (mbid) => (mbid === 'm1' ? null : 'https://ia/x.jpg'),
      download: async () => {
        throw new Error('HTTP 503');
      },
    });
    expect(report).toEqual({ missing: 2, filled: 0, noImage: 1, failed: 1, lastError: 'HTTP 503' });
    expect(discFillMessage(report)).toBe(
      'Uzupełnione zdjęcia płyt: 0. Bez zdjęcia w Cover Art Archive: 1. Nie udało się pobrać: 1 (HTTP 503).',
    );
  });

  test('błąd sieci przy szukaniu zdjęcia → failed z przyczyną, nie „brak zdjęcia”', async () => {
    const db = createTestDb();
    addAlbum(db, { source: 'MUSICBRAINZ', mbid: 'm1', title: '1', artists: [{ artist: { name: 'A' } }], tracks: [] });
    const report = await fillMissingDiscImages(db, {
      findDiscImage: async () => {
        throw new Error('Network request failed');
      },
      download: async () => 'file:///x.jpg',
    });
    expect(report).toEqual({ missing: 1, filled: 0, noImage: 0, failed: 1, lastError: 'Network request failed' });
  });

  test('komunikat, gdy niczego nie brakuje', () => {
    expect(discFillMessage({ missing: 0, filled: 0, noImage: 0, failed: 0, lastError: null })).toBe(
      'Wszystkie płyty z MusicBrainz mają już sprawdzone zdjęcia.',
    );
  });
});
