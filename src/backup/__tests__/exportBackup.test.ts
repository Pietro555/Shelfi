import { createTestDb } from '@/db/testing/testDb';
import { addAlbum } from '@/shelf/repository';

import { exportBackup } from '../exportBackup';
import { parseBackup } from '../parseBackup';

function seed() {
  const db = createTestDb();
  addAlbum(
    db,
    {
      mbid: 'rel-1',
      releaseGroupMbid: 'rg-1',
      source: 'MUSICBRAINZ',
      title: 'Abbey Road',
      year: 1969,
      label: 'Apple',
      barcode: '5099750442227',
      coverPath: 'file:///covers/abbey.jpg',
      artists: [
        {
          artist: { mbid: 'art-1', name: 'The Beatles', bio: 'Opis', bioLang: 'pl', imagePath: 'file:///covers/b.jpg' },
          joinPhrase: null,
        },
      ],
      tracks: [
        { discNo: 1, position: 1, title: 'Come Together', lengthMs: 259000 },
        { discNo: 2, position: 1, title: 'Bonus', lengthMs: null },
      ],
    },
    100,
  );
  addAlbum(
    db,
    { source: 'MANUAL', title: 'Demo', format: 'VINYL', artists: [{ artist: { name: 'Garaż' } }], tracks: [] },
    200,
  );
  return db;
}

test('eksport zawiera wszystkie albumy z polami, artystami i utworami', async () => {
  const backup = await exportBackup(seed(), async () => 'QkFTRTY0', new Date('2026-12-12T10:00:00Z'));
  expect(backup).toMatchObject({ app: 'shelfi', version: 7, exportedAt: '2026-12-12T10:00:00.000Z' });
  expect(backup.albums).toHaveLength(2);
  const abbey = backup.albums.find((a) => a.title === 'Abbey Road')!;
  expect(abbey).toMatchObject({
    mbid: 'rel-1',
    releaseGroupMbid: 'rg-1',
    source: 'MUSICBRAINZ',
    year: 1969,
    label: 'Apple',
    barcode: '5099750442227',
    format: 'CD',
    addedAt: 100,
    cover: { mime: 'image/jpeg', base64: 'QkFTRTY0' },
  });
  expect(abbey.artists[0]).toMatchObject({
    artist: { mbid: 'art-1', name: 'The Beatles', bio: 'Opis', bioLang: 'pl', image: 'QkFTRTY0' },
    joinPhrase: null,
  });
  expect(abbey.tracks).toEqual([
    { discNo: 1, position: 1, title: 'Come Together', lengthMs: 259000 },
    { discNo: 2, position: 1, title: 'Bonus', lengthMs: null },
  ]);
  expect(backup.albums.find((a) => a.title === 'Demo')).toMatchObject({
    source: 'MANUAL',
    format: 'VINYL',
    addedAt: 200,
  });
});

test('okładka: base64 z readImage; brak ścieżki albo brak pliku (null lub wyjątek) → cover: null', async () => {
  const db = seed();
  const backup = await exportBackup(db, async (path) => {
    if (path.endsWith('abbey.jpg')) throw new Error('brak pliku');
    return null;
  });
  expect(backup.albums.map((a) => a.cover)).toEqual([null, null]);
  expect(backup.albums.find((a) => a.title === 'Abbey Road')!.artists[0].artist.image).toBeNull();
});

test('zdjęcie artysty trafia do kopii raz, przy jego pierwszej płycie', async () => {
  const db = seed();
  addAlbum(
    db,
    {
      mbid: 'rel-2',
      source: 'MUSICBRAINZ',
      title: 'Let It Be',
      artists: [{ artist: { mbid: 'art-1', name: 'The Beatles' }, joinPhrase: null }],
      tracks: [],
    },
    300,
  );
  const read = jest.fn(async (path: string) => `B64:${path}`);
  const backup = await exportBackup(db, read);
  const images = backup.albums
    .flatMap((a) => a.artists)
    .filter((a) => a.artist.mbid === 'art-1')
    .map((a) => a.artist.image);
  expect(images.filter((i) => i !== null)).toEqual(['B64:file:///covers/b.jpg']);
  expect(read.mock.calls.filter(([p]) => p === 'file:///covers/b.jpg')).toHaveLength(1);
});

test('kolor i zdjęcie płyty trafiają do kopii', async () => {
  const db = createTestDb();
  addAlbum(db, {
    source: 'MANUAL',
    title: 'Kolor',
    format: 'VINYL',
    discColor: 'blue',
    discImagePath: 'file:///covers/disc.jpg',
    artists: [{ artist: { name: 'A' } }],
    tracks: [],
  });
  const backup = await exportBackup(db, async (p) => (p === 'file:///covers/disc.jpg' ? 'DISC' : null));
  expect(backup.albums[0]).toMatchObject({ discColor: 'blue', disc: { mime: 'image/jpeg', base64: 'DISC' } });
});

test('gatunki i linki do odsłuchu trafiają do kopii (v3)', async () => {
  const db = createTestDb();
  addAlbum(db, {
    source: 'MANUAL',
    title: 'G',
    genres: ['jazz'],
    spotifyUrl: 'https://open.spotify.com/album/s',
    youtubeUrl: null,
    artists: [{ artist: { name: 'A' } }],
    tracks: [],
  });
  addAlbum(db, { source: 'MANUAL', title: 'Bez', artists: [{ artist: { name: 'B' } }], tracks: [] });
  const backup = await exportBackup(db, async () => null);
  const byTitle = Object.fromEntries(backup.albums.map((a) => [a.title, a]));
  expect(byTitle.G).toMatchObject({ genres: ['jazz'], spotifyUrl: 'https://open.spotify.com/album/s', youtubeUrl: null });
  expect(byTitle.Bez).toMatchObject({ genres: null, spotifyUrl: null, youtubeUrl: null });
});

test('obroty i strony winyla trafiają do kopii (v4); utwór bez strony bez pola side', async () => {
  const db = createTestDb();
  addAlbum(db, {
    source: 'MANUAL',
    title: 'LP',
    format: 'VINYL',
    speed: 45,
    speedGuessed: true,
    artists: [{ artist: { name: 'X' } }],
    tracks: [
      { position: 1, side: 'A', title: 'A1' },
      { position: 2, title: 'Bez strony' },
    ],
  });
  const [lp] = (await exportBackup(db, async () => null)).albums;
  expect(lp).toMatchObject({ format: 'VINYL', speed: 45, speedGuessed: true });
  expect(lp.tracks).toEqual([
    { discNo: 1, side: 'A', position: 1, title: 'A1', lengthMs: null },
    { discNo: 1, position: 2, title: 'Bez strony', lengthMs: null },
  ]);
});

test('ulubione, numer katalogowy i kraj trafiają do kopii (v5)', async () => {
  const db = createTestDb();
  addAlbum(db, {
    source: 'MUSICBRAINZ',
    title: 'Fav',
    favorite: true,
    catalogNumber: 'PCS 7088',
    country: 'GB',
    artists: [{ artist: { name: 'X' } }],
    tracks: [],
  });
  addAlbum(db, { source: 'MANUAL', title: 'Zwykła', artists: [{ artist: { name: 'Y' } }], tracks: [] });
  const albums = (await exportBackup(db, async () => null)).albums;
  expect(albums.find((a) => a.title === 'Fav')).toMatchObject({
    favorite: true,
    catalogNumber: 'PCS 7088',
    country: 'GB',
  });
  expect(albums.find((a) => a.title === 'Zwykła')).toMatchObject({ favorite: false, catalogNumber: null, country: null });
});

test('miejsce na półce i kolor grzbietu trafiają do kopii (v6)', async () => {
  const db = createTestDb();
  const base = { source: 'MANUAL' as const, artists: [{ artist: { name: 'X' } }], tracks: [] };
  addAlbum(db, { ...base, title: 'A', shelfOrder: 3, spineColor: '#aa0000' });
  addAlbum(db, { ...base, title: 'B', shelfOrder: null });
  const albums = (await exportBackup(db, async () => null)).albums;
  expect(albums.find((a) => a.title === 'A')).toMatchObject({ shelfOrder: 3, spineColor: '#aa0000' });
  expect(albums.find((a) => a.title === 'B')).toMatchObject({ shelfOrder: null, spineColor: null });
});

test('wykonawcy utworów przechodzą przez kopię; niesprawdzeni zostają bez pola', async () => {
  const db = createTestDb();
  addAlbum(db, {
    source: 'MANUAL',
    title: 'Składanka',
    artists: [{ artist: { name: 'VA' } }],
    tracks: [
      { position: 1, title: 'Arahja', artistCredit: 'Kult' },
      { position: 2, title: 'B', artistCredit: '' },
      { position: 3, title: 'C' },
    ],
  });
  const { albums } = parseBackup(JSON.stringify(await exportBackup(db, async () => null)));
  expect(albums[0].tracks.map((t) => t.artistCredit)).toEqual(['Kult', '', undefined]);
});
