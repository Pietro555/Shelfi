import { createTestDb } from '@/db/testing/testDb';
import { addAlbum, getAlbum, listShelf } from '@/shelf/repository';

import { importBackup } from '../importBackup';
import type { BackupAlbum, Backup } from '../types';

function album(over: Partial<BackupAlbum>): BackupAlbum {
  return {
    id: 'id-x',
    mbid: null,
    releaseGroupMbid: null,
    source: 'MANUAL',
    title: 'X',
    year: null,
    label: null,
    barcode: null,
    format: 'CD',
    addedAt: 1,
    notes: null,
    cover: null,
    artists: [{ artist: { name: 'Artysta', image: null }, joinPhrase: null }],
    tracks: [],
    ...over,
  };
}

const backup = (albums: BackupAlbum[]): Backup => ({ app: 'shelfi', version: 1, exportedAt: '', albums });

function fakeFiles(failOn?: number) {
  const saved: string[] = [];
  const deleted: string[] = [];
  let n = 0;
  return {
    saved,
    deleted,
    files: {
      saveImage: (b64: string) => {
        n++;
        if (n === failOn) throw new Error('dysk pełny');
        const path = `file:///img/${n}-${b64}.jpg`;
        saved.push(path);
        return path;
      },
      deleteImage: (p: string) => deleted.push(p),
    },
  };
}

test('merge do pustej bazy dodaje wszystko z id, addedAt, artystami, utworami i okładką', () => {
  const db = createTestDb();
  const { files } = fakeFiles();
  const result = importBackup(
    db,
    backup([
      album({
        id: 'abbey',
        mbid: 'rel-1',
        source: 'MUSICBRAINZ',
        title: 'Abbey Road',
        addedAt: 42,
        cover: { mime: 'image/jpeg', base64: 'COVER' },
        artists: [{ artist: { mbid: 'art-1', name: 'The Beatles', bio: 'Opis', image: 'FACE' }, joinPhrase: null }],
        tracks: [{ discNo: 1, position: 1, title: 'Come Together', lengthMs: 1000 }],
      }),
    ]),
    'merge',
    files,
  );
  expect(result).toEqual({ added: 1, skipped: 0, removedImagePaths: [] });
  const a = getAlbum(db, 'abbey')!;
  expect(a).toMatchObject({ title: 'Abbey Road', addedAt: 42, coverPath: 'file:///img/1-COVER.jpg' });
  expect(a.artists[0]).toMatchObject({ name: 'The Beatles', bio: 'Opis', imagePath: 'file:///img/2-FACE.jpg' });
  expect(a.tracks).toEqual([{ discNo: 1, side: null, position: 1, title: 'Come Together', lengthMs: 1000 }]);
});

test('merge pomija płyty już obecne (to samo mbid, a dla ręcznych to samo id) i je liczy', () => {
  const db = createTestDb();
  addAlbum(db, {
    mbid: 'rel-1',
    source: 'MUSICBRAINZ',
    title: 'Abbey',
    artists: [{ artist: { name: 'B' } }],
    tracks: [],
  });
  addAlbum(db, { id: 'manual-1', source: 'MANUAL', title: 'Demo', artists: [{ artist: { name: 'G' } }], tracks: [] });
  const { files } = fakeFiles();
  const result = importBackup(
    db,
    backup([
      album({ id: 'other-id', mbid: 'rel-1', source: 'MUSICBRAINZ', title: 'Abbey' }),
      album({ id: 'manual-1', title: 'Demo' }),
      album({ id: 'new', title: 'Nowa' }),
    ]),
    'merge',
    files,
  );
  expect(result).toMatchObject({ added: 1, skipped: 2 });
  expect(
    listShelf(db)
      .map((i) => i.title)
      .sort(),
  ).toEqual(['Abbey', 'Demo', 'Nowa']);
});

test('replace usuwa dotychczasowe płyty i zwraca ścieżki ich okładek i zdjęć artystów', () => {
  const db = createTestDb();
  addAlbum(db, {
    source: 'MANUAL',
    title: 'Stara',
    coverPath: 'file:///old/cover.jpg',
    artists: [{ artist: { mbid: 'x', name: 'Stary', imagePath: 'file:///old/face.jpg' } }],
    tracks: [],
  });
  const { files } = fakeFiles();
  const result = importBackup(db, backup([album({ id: 'n', title: 'Nowa' })]), 'replace', files);
  expect(result.added).toBe(1);
  expect(result.removedImagePaths.sort()).toEqual(['file:///old/cover.jpg', 'file:///old/face.jpg']);
  expect(listShelf(db).map((i) => i.title)).toEqual(['Nowa']);
});

test('błąd saveImage w połowie: baza bez zmian, zapisane pliki usunięte', () => {
  const db = createTestDb();
  addAlbum(db, { source: 'MANUAL', title: 'Była', artists: [{ artist: { name: 'A' } }], tracks: [] });
  const { files, saved, deleted } = fakeFiles(2);
  expect(() =>
    importBackup(
      db,
      backup([
        album({ id: 'a', title: 'A', cover: { mime: 'image/jpeg', base64: 'ONE' } }),
        album({ id: 'b', title: 'B', cover: { mime: 'image/jpeg', base64: 'TWO' } }),
      ]),
      'replace',
      files,
    ),
  ).toThrow('dysk pełny');
  expect(deleted).toEqual(saved);
  expect(saved).toHaveLength(1);
  expect(listShelf(db).map((i) => i.title)).toEqual(['Była']);
});

test('zdjęcie artysty zapisywane raz na artystę, a artysta z półki ze zdjęciem go zachowuje', () => {
  const db = createTestDb();
  addAlbum(db, {
    source: 'MUSICBRAINZ',
    mbid: 'old',
    title: 'Stara',
    artists: [{ artist: { mbid: 'art-kept', name: 'Ma zdjęcie', imagePath: 'file:///kept.jpg' } }],
    tracks: [],
  });
  const { files, saved } = fakeFiles();
  const lp = { artist: { mbid: 'art-lp', name: 'Linkin Park', image: 'FACE' }, joinPhrase: null };
  const kept = { artist: { mbid: 'art-kept', name: 'Ma zdjęcie', image: 'OTHER' }, joinPhrase: null };
  importBackup(
    db,
    backup([
      album({ id: 'm', mbid: 'r1', source: 'MUSICBRAINZ', title: 'Meteora', artists: [lp] }),
      album({ id: 'h', mbid: 'r2', source: 'MUSICBRAINZ', title: 'Hybrid Theory', artists: [lp] }),
      album({ id: 'k', mbid: 'r3', source: 'MUSICBRAINZ', title: 'Nowa', artists: [kept] }),
    ]),
    'merge',
    files,
  );
  expect(saved).toEqual(['file:///img/1-FACE.jpg']);
  const paths = Object.fromEntries(listShelf(db).map((i) => [i.title, i.artistImagePath]));
  expect(paths).toMatchObject({
    Meteora: 'file:///img/1-FACE.jpg',
    'Hybrid Theory': 'file:///img/1-FACE.jpg',
    Nowa: 'file:///kept.jpg',
  });
});

test('merge: zdjęcie artysty z pominiętej płyty trafia do artysty z półki, który go nie ma', () => {
  const db = createTestDb();
  addAlbum(
    db,
    {
      mbid: 'rel-1',
      source: 'MUSICBRAINZ',
      title: 'Abbey Road',
      artists: [{ artist: { mbid: 'art-1', name: 'The Beatles' }, joinPhrase: null }],
      tracks: [],
    },
    1,
  );
  const { files, saved } = fakeFiles();
  importBackup(
    db,
    backup([
      album({
        id: 'a1',
        mbid: 'rel-1',
        artists: [{ artist: { mbid: 'art-1', name: 'The Beatles', image: 'FACE' }, joinPhrase: null }],
      }),
      album({
        id: 'a2',
        mbid: 'rel-2',
        artists: [{ artist: { mbid: 'art-1', name: 'The Beatles', image: null }, joinPhrase: null }],
      }),
    ]),
    'merge',
    files,
  );
  expect(saved).toEqual(['file:///img/1-FACE.jpg']);
  expect(getAlbum(db, 'a2')!.artists[0].imagePath).toBe('file:///img/1-FACE.jpg');
});

test('replace zwraca też ścieżkę zdjęcia płyty', () => {
  const db = createTestDb();
  addAlbum(db, {
    source: 'MANUAL',
    title: 'Stara',
    discImagePath: 'file:///old/disc.jpg',
    artists: [{ artist: { name: 'Stary' } }],
    tracks: [],
  });
  const { files } = fakeFiles();
  const result = importBackup(db, backup([]), 'replace', files);
  expect(result.removedImagePaths).toEqual(['file:///old/disc.jpg']);
});

test('import odtwarza kolor i zdjęcie płyty; kopia bez tych pól (v1) daje null', () => {
  const db = createTestDb();
  const { files } = fakeFiles();
  importBackup(
    db,
    backup([
      album({
        id: 'v',
        title: 'Winyl',
        format: 'VINYL',
        discColor: 'green',
        disc: { mime: 'image/jpeg', base64: 'D' },
      }),
      album({ id: 'old', title: 'Stara' }),
    ]),
    'merge',
    files,
  );
  expect(getAlbum(db, 'v')).toMatchObject({ discColor: 'green', discImagePath: 'file:///img/1-D.jpg' });
  expect(getAlbum(db, 'old')).toMatchObject({ discColor: null, discImagePath: null });
});

test('import odtwarza gatunki i linki; kopia bez tych pól (v1/v2) daje null', () => {
  const db = createTestDb();
  const { files } = fakeFiles();
  importBackup(
    db,
    backup([
      album({ id: 'g', title: 'G', genres: ['rock'], spotifyUrl: null, youtubeUrl: 'https://music.youtube.com/x' }),
      album({ id: 'old', title: 'Stara' }),
    ]),
    'merge',
    files,
  );
  expect(getAlbum(db, 'g')).toMatchObject({ genres: ['rock'], youtubeUrl: 'https://music.youtube.com/x' });
  expect(getAlbum(db, 'old')).toMatchObject({ genres: null, spotifyUrl: null, youtubeUrl: null });
});

test('import v4: format Inne, obroty z flagą i strony utworów; starsza kopia bez nich → null', () => {
  const db = createTestDb();
  const { files } = fakeFiles();
  importBackup(
    db,
    {
      ...backup([
        album({
          id: 'lp',
          format: 'VINYL',
          speed: 33,
          speedGuessed: true,
          tracks: [{ position: 1, side: 'B', title: 'B1' }],
        }),
        album({ id: 'old', title: 'Stara', format: 'OTHER' }),
      ]),
      version: 4,
    },
    'merge',
    files,
  );
  expect(getAlbum(db, 'lp')).toMatchObject({ speed: 33, speedGuessed: true });
  expect(getAlbum(db, 'lp')!.tracks[0].side).toBe('B');
  expect(getAlbum(db, 'old')).toMatchObject({ format: 'OTHER', speed: null, speedGuessed: false });
});

test('import v5: ulubione, numer katalogowy i kraj; starsza kopia bez nich → nie ulubiona i null', () => {
  const db = createTestDb();
  const { files } = fakeFiles();
  importBackup(
    db,
    {
      ...backup([
        album({ id: 'fav', favorite: true, catalogNumber: 'PCS 7088', country: 'GB' }),
        album({ id: 'old', title: 'Stara' }),
      ]),
      version: 5,
    },
    'merge',
    files,
  );
  expect(getAlbum(db, 'fav')).toMatchObject({ favorite: true, catalogNumber: 'PCS 7088', country: 'GB' });
  expect(getAlbum(db, 'old')).toMatchObject({ favorite: false, catalogNumber: null, country: null });
});

describe('import v6: miejsce na półce i kolor grzbietu', () => {
  const v6 = (albums: BackupAlbum[]): Backup => ({ ...backup(albums), version: 6 });
  const order = (db: ReturnType<typeof createTestDb>) =>
    listShelf(db)
      .filter((a) => a.shelfOrder != null)
      .sort((a, b) => a.shelfOrder! - b.shelfOrder!)
      .map((a) => a.title);

  test('zastąpienie odtwarza kolejność i kolory', () => {
    const db = createTestDb();
    const { files } = fakeFiles();
    importBackup(
      db,
      v6([
        album({ id: 'a', title: 'A', shelfOrder: 2, spineColor: '#aa0000' }),
        album({ id: 'b', title: 'B', shelfOrder: 1 }),
      ]),
      'replace',
      files,
    );
    expect(order(db)).toEqual(['B', 'A']);
    expect(listShelf(db).find((a) => a.title === 'A')!.spineColor).toBe('#aa0000');
  });

  test('scalanie dokłada płyty z kopii za płytami już ustawionymi, w kolejności z kopii', () => {
    const db = createTestDb();
    addAlbum(db, { source: 'MANUAL', title: 'Moja', shelfOrder: 5, artists: [{ artist: { name: 'Z' } }], tracks: [] });
    const { files } = fakeFiles();
    importBackup(
      db,
      v6([album({ id: 'a', title: 'A', shelfOrder: 2 }), album({ id: 'b', title: 'B', shelfOrder: 1 })]),
      'merge',
      files,
    );
    expect(order(db)).toEqual(['Moja', 'B', 'A']);
  });

  test('starsza kopia bez miejsca: płyty bez miejsca, kolor do policzenia', () => {
    const db = createTestDb();
    const { files } = fakeFiles();
    importBackup(db, backup([album({ id: 'a', title: 'A' })]), 'merge', files);
    expect(listShelf(db)[0]).toMatchObject({ shelfOrder: null, spineColor: null });
  });
});
