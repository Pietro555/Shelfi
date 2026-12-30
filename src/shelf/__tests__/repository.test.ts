import { sql } from 'drizzle-orm';

import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';

import { addAlbum, deleteAlbum, findAlbumByBarcode, getAlbum, listShelf, setFavorite, updateAlbum } from '../repository';
import { DuplicateAlbumError, type NewAlbum } from '../types';

function sampleAlbum(overrides: Partial<NewAlbum> = {}): NewAlbum {
  return {
    mbid: null,
    source: 'MUSICBRAINZ',
    title: 'Abbey Road',
    year: 1969,
    artists: [{ artist: { mbid: 'art-beatles', name: 'The Beatles' } }],
    tracks: [{ position: 1, title: 'Come Together', lengthMs: 259000 }],
    ...overrides,
  };
}

function count(db: ShelfDb, table: string): number {
  return db.get<{ n: number }>(sql.raw(`SELECT count(*) AS n FROM ${table}`))!.n;
}

let db: ShelfDb;
beforeEach(() => {
  db = createTestDb();
});

test('addAlbum + getAlbum zwraca komplet danych z utworami w kolejności płyty', () => {
  const id = addAlbum(
    db,
    sampleAlbum({
      mbid: 'rel-1',
      label: 'Apple',
      tracks: [
        { discNo: 2, position: 1, title: 'D2T1' },
        { discNo: 1, position: 2, title: 'D1T2' },
        { discNo: 1, position: 1, title: 'D1T1', lengthMs: 1000 },
      ],
    }),
  );
  const album = getAlbum(db, id)!;
  expect(album).toMatchObject({
    id,
    mbid: 'rel-1',
    title: 'Abbey Road',
    artistCredit: 'The Beatles',
    year: 1969,
    label: 'Apple',
    format: 'CD',
    source: 'MUSICBRAINZ',
    coverPath: null,
  });
  expect(album.tracks.map((t) => [t.discNo, t.position, t.title])).toEqual([
    [1, 1, 'D1T1'],
    [1, 2, 'D1T2'],
    [2, 1, 'D2T1'],
  ]);
  expect(album.tracks[0].lengthMs).toBe(1000);
  expect(album.artists[0]).toMatchObject({
    mbid: 'art-beatles',
    name: 'The Beatles',
  });
});

test('ten sam artysta (mbid) przy dwóch albumach zapisany raz', () => {
  const a = addAlbum(db, sampleAlbum({ mbid: 'rel-1' }));
  const b = addAlbum(db, sampleAlbum({ mbid: 'rel-2', title: 'Let It Be' }));
  expect(count(db, 'artists')).toBe(1);
  expect(getAlbum(db, a)!.artists[0].id).toBe(getAlbum(db, b)!.artists[0].id);
});

test('drugi album z tym samym mbid rzuca DuplicateAlbumError z id istniejącego', () => {
  const firstId = addAlbum(db, sampleAlbum({ mbid: 'rel-1' }));
  let error: unknown;
  try {
    addAlbum(db, sampleAlbum({ mbid: 'rel-1' }));
  } catch (e) {
    error = e;
  }
  expect(error).toBeInstanceOf(DuplicateAlbumError);
  expect((error as DuplicateAlbumError).existingId).toBe(firstId);
  expect(count(db, 'albums')).toBe(1);
});

test('albumy ręczne bez mbid nie kolidują', () => {
  const manual = sampleAlbum({
    source: 'MANUAL',
    mbid: null,
    artists: [{ artist: { name: 'X' } }],
  });
  addAlbum(db, manual);
  addAlbum(db, manual);
  expect(listShelf(db)).toHaveLength(2);
  // Ten sam ręczny artysta (po nazwie) – jeden wiersz, bez duplikatu.
  expect(count(db, 'artists')).toBe(1);
});

test('artistCredit skleja artystów z joinPhrase', () => {
  const sg = addAlbum(
    db,
    sampleAlbum({
      artists: [{ artist: { name: 'Simon' }, joinPhrase: ' & ' }, { artist: { name: 'Garfunkel' } }],
    }),
  );
  const ab = addAlbum(
    db,
    sampleAlbum({
      artists: [{ artist: { name: 'A' } }, { artist: { name: 'B' } }],
    }),
  );
  expect(getAlbum(db, sg)!.artistCredit).toBe('Simon & Garfunkel');
  expect(getAlbum(db, ab)!.artistCredit).toBe('A, B');
});

test('listShelf sortuje po artyście, roku, tytule', () => {
  addAlbum(
    db,
    sampleAlbum({
      title: 'Z',
      year: 1990,
      artists: [{ artist: { name: 'B' } }],
    }),
  );
  addAlbum(
    db,
    sampleAlbum({
      title: 'Y',
      year: 2000,
      artists: [{ artist: { name: 'A' } }],
    }),
  );
  addAlbum(
    db,
    sampleAlbum({
      title: 'X',
      year: 1995,
      artists: [{ artist: { name: 'A' } }],
    }),
  );
  expect(listShelf(db).map((i) => i.title)).toEqual(['X', 'Y', 'Z']);
});

test('deleteAlbum usuwa utwory i osieroconego artystę, zostawia współdzielonego', () => {
  const a = addAlbum(
    db,
    sampleAlbum({
      mbid: 'rel-a',
      artists: [
        { artist: { mbid: 'art-1', name: 'Shared' }, joinPhrase: ' feat. ' },
        { artist: { mbid: 'art-2', name: 'Only A' } },
      ],
    }),
  );
  addAlbum(
    db,
    sampleAlbum({
      mbid: 'rel-b',
      artists: [{ artist: { mbid: 'art-1', name: 'Shared' } }],
    }),
  );

  deleteAlbum(db, a);

  expect(getAlbum(db, a)).toBeNull();
  expect(db.get<{ n: number }>(sql`SELECT count(*) AS n FROM tracks WHERE album_id = ${a}`)!.n).toBe(0);
  const mbids = db.all<{ mbid: string }>(sql`SELECT mbid FROM artists`).map((r) => r.mbid);
  expect(mbids).toEqual(['art-1']);
});

test('getAlbum nieistniejącego id zwraca null', () => {
  expect(getAlbum(db, 'nope')).toBeNull();
});

test('ponowne dodanie artysty bez bio nie kasuje zapisanych danych', () => {
  const first = addAlbum(
    db,
    sampleAlbum({
      mbid: 'rel-1',
      artists: [
        {
          artist: {
            mbid: 'art-1',
            name: 'A',
            bio: 'Opis',
            bioLang: 'pl',
            country: 'GB',
          },
        },
      ],
    }),
  );
  addAlbum(
    db,
    sampleAlbum({
      mbid: 'rel-2',
      artists: [{ artist: { mbid: 'art-1', name: 'A (nowa nazwa)' } }],
    }),
  );

  const artist = getAlbum(db, first)!.artists[0];
  expect(artist).toMatchObject({
    name: 'A (nowa nazwa)',
    bio: 'Opis',
    bioLang: 'pl',
  });
  expect(db.get<{ country: string }>(sql`SELECT country FROM artists WHERE mbid = 'art-1'`)!.country).toBe('GB');
});

describe('updateAlbum', () => {
  test('zmienia pola i zastępuje utwory', () => {
    const id = addAlbum(
      db,
      sampleAlbum({
        source: 'MANUAL',
        artists: [{ artist: { name: 'Stary' } }],
      }),
    );
    updateAlbum(db, id, {
      title: 'Nowy tytuł',
      artistName: 'Nowy artysta',
      year: 2001,
      label: 'L',
      notes: 'n',
      format: 'VINYL',
      coverPath: '/c.jpg',
      tracks: [
        { position: 1, title: 'A' },
        { position: 2, title: 'B', lengthMs: 1000 },
      ],
    });
    const album = getAlbum(db, id)!;
    expect(album).toMatchObject({
      title: 'Nowy tytuł',
      artistCredit: 'Nowy artysta',
      year: 2001,
      label: 'L',
      notes: 'n',
      format: 'VINYL',
      coverPath: '/c.jpg',
    });
    expect(album.tracks.map((t) => t.title)).toEqual(['A', 'B']);
  });

  test('bez tracks zostawia utwory, a dla MUSICBRAINZ ignoruje artistName', () => {
    const id = addAlbum(db, sampleAlbum({ mbid: 'rel-1' }));
    updateAlbum(db, id, {
      title: 'X',
      artistName: 'Inny',
      year: null,
      label: null,
      notes: null,
      format: 'CD',
    });
    const album = getAlbum(db, id)!;
    expect(album.tracks).toHaveLength(1);
    expect(album.artistCredit).toBe('The Beatles');
    expect(album.coverPath).toBeNull();
  });
});

describe('updateAlbum: artysta płyty ręcznej', () => {
  const manual = (artist: string, title: string, imagePath?: string) =>
    sampleAlbum({ source: 'MANUAL', title, artists: [{ artist: { name: artist, imagePath } }] });
  const edit = (artistName: string) => ({ title: 'T', artistName, year: null, label: null, notes: null, format: 'CD' as const });

  test('zmiana nazwy na jednej płycie nie zmienia artysty innych płyt', () => {
    const a = addAlbum(db, manual('Kult', 'A'));
    const b = addAlbum(db, manual('Kult', 'B'));
    updateAlbum(db, a, edit('Kazik'));
    expect(getAlbum(db, a)!.artistCredit).toBe('Kazik');
    expect(getAlbum(db, b)!.artistCredit).toBe('Kult');
    expect(count(db, 'artists')).toBe(2);
  });

  test('nazwa istniejącego artysty łączy płytę z nim, a osierocony artysta znika ze zdjęciem', () => {
    addAlbum(db, sampleAlbum({ mbid: 'r1', artists: [{ artist: { mbid: 'art-kult', name: 'Kult' } }] }));
    const b = addAlbum(db, manual('Klut', 'B', 'file:///klut.jpg'));
    const removed = updateAlbum(db, b, edit('kult'));
    expect(getAlbum(db, b)!.artists[0].mbid).toBe('art-kult');
    expect(count(db, 'artists')).toBe(1);
    expect(removed).toEqual(['file:///klut.jpg']);
  });

  test('artysta tylko tej płyty jest przemianowany w miejscu (zostaje zdjęcie)', () => {
    const a = addAlbum(db, manual('Klut', 'A', 'file:///k.jpg'));
    const removed = updateAlbum(db, a, edit('Kult'));
    expect(getAlbum(db, a)!.artists[0]).toMatchObject({ name: 'Kult', imagePath: 'file:///k.jpg' });
    expect(count(db, 'artists')).toBe(1);
    expect(removed).toEqual([]);
  });

  test('ta sama nazwa (inna wielkość liter) poprawia pisownię wspólnego artysty', () => {
    const a = addAlbum(db, manual('kult', 'A'));
    const b = addAlbum(db, manual('kult', 'B'));
    updateAlbum(db, a, edit('Kult'));
    expect(getAlbum(db, b)!.artistCredit).toBe('Kult');
    expect(count(db, 'artists')).toBe(1);
  });
});

describe('findAlbumByBarcode', () => {
  test('znajduje płytę po identycznym kodzie', () => {
    const id = addAlbum(db, sampleAlbum({ barcode: '5099750442227' }));
    expect(findAlbumByBarcode(db, '5099750442227')?.id).toBe(id);
    expect(findAlbumByBarcode(db, '5099750442227')?.artistCredit).toBe('The Beatles');
  });

  test('UPC-A na półce, EAN-13 z wiodącym zerem w skanie (i odwrotnie)', () => {
    const upc = addAlbum(db, sampleAlbum({ barcode: '724384260521' }));
    expect(findAlbumByBarcode(db, '0724384260521')?.id).toBe(upc);
    deleteAlbum(db, upc);
    const ean = addAlbum(db, sampleAlbum({ barcode: '0724384260521' }));
    expect(findAlbumByBarcode(db, '724384260521')?.id).toBe(ean);
  });

  test('brak płyty albo niepoprawny kod → null', () => {
    addAlbum(db, sampleAlbum({ barcode: '5099750442227' }));
    expect(findAlbumByBarcode(db, '0724384260521')).toBeNull();
    expect(findAlbumByBarcode(db, '5099750442228')).toBeNull();
    expect(findAlbumByBarcode(db, '')).toBeNull();
  });
});

describe('zdjęcia artystów', () => {
  test('listShelf zwraca artistImagePath pierwszego artysty', () => {
    addAlbum(
      db,
      sampleAlbum({ artists: [{ artist: { mbid: 'art-beatles', name: 'The Beatles', imagePath: '/a/b.jpg' } }] }),
    );
    expect(listShelf(db)[0].artistImagePath).toBe('/a/b.jpg');
  });

  test('ponowne dodanie bez zdjęcia nie kasuje zapisanego imagePath', () => {
    addAlbum(
      db,
      sampleAlbum({ artists: [{ artist: { mbid: 'art-beatles', name: 'The Beatles', imagePath: '/a/b.jpg' } }] }),
    );
    addAlbum(db, sampleAlbum({ title: 'Help!', artists: [{ artist: { mbid: 'art-beatles', name: 'The Beatles' } }] }));
    expect(listShelf(db).map((i) => i.artistImagePath)).toEqual(['/a/b.jpg', '/a/b.jpg']);
  });

  test('deleteAlbum zwraca ścieżki zdjęć osieroconych artystów', () => {
    const a = addAlbum(
      db,
      sampleAlbum({ artists: [{ artist: { mbid: 'art-beatles', name: 'The Beatles', imagePath: '/a/b.jpg' } }] }),
    );
    const b = addAlbum(db, sampleAlbum({ title: 'Help!' }));
    expect(deleteAlbum(db, a)).toEqual([]);
    expect(deleteAlbum(db, b)).toEqual(['/a/b.jpg']);
  });

  test('getAlbum zwraca imagePath artysty', () => {
    const id = addAlbum(
      db,
      sampleAlbum({ artists: [{ artist: { mbid: 'art-beatles', name: 'The Beatles', imagePath: '/a/b.jpg' } }] }),
    );
    expect(getAlbum(db, id)?.artists[0].imagePath).toBe('/a/b.jpg');
  });
});

describe('płyta: kolor i zdjęcie', () => {
  const edit = { title: 'Abbey Road', year: 1969, label: null, notes: null, format: 'VINYL' as const };

  test('addAlbum zapisuje kolor i zdjęcie płyty, getAlbum je zwraca', () => {
    const id = addAlbum(db, sampleAlbum({ format: 'VINYL', discColor: 'red', discImagePath: 'file:///d.jpg' }));
    const album = getAlbum(db, id)!;
    expect(album.discColor).toBe('red');
    expect(album.discImagePath).toBe('file:///d.jpg');
  });

  test('album bez tych pól ma null', () => {
    const album = getAlbum(db, addAlbum(db, sampleAlbum()))!;
    expect(album.discColor).toBeNull();
    expect(album.discImagePath).toBeNull();
  });

  test('updateAlbum zmienia kolor, a pominięty kolor zostawia', () => {
    const id = addAlbum(db, sampleAlbum({ format: 'VINYL', discColor: 'red' }));
    updateAlbum(db, id, { ...edit, discColor: 'clear' });
    expect(getAlbum(db, id)!.discColor).toBe('clear');
    updateAlbum(db, id, edit);
    expect(getAlbum(db, id)!.discColor).toBe('clear');
    updateAlbum(db, id, { ...edit, discColor: null });
    expect(getAlbum(db, id)!.discColor).toBeNull();
  });
});

describe('gatunki, linki do odsłuchu i znacznik zmian', () => {
  test('addAlbum zapisuje gatunki i linki, getAlbum je zwraca', () => {
    const id = addAlbum(
      db,
      sampleAlbum({
        genres: ['rock', 'pop'],
        spotifyUrl: 'https://open.spotify.com/album/x',
        youtubeUrl: 'https://music.youtube.com/playlist?list=y',
      }),
    );
    expect(getAlbum(db, id)).toMatchObject({
      genres: ['rock', 'pop'],
      spotifyUrl: 'https://open.spotify.com/album/x',
      youtubeUrl: 'https://music.youtube.com/playlist?list=y',
    });
  });

  test('bez gatunków i linków – null (nie sprawdzano)', () => {
    const id = addAlbum(db, sampleAlbum());
    expect(getAlbum(db, id)).toMatchObject({ genres: null, spotifyUrl: null, youtubeUrl: null });
  });

  test('pusta lista gatunków zostaje pusta (sprawdzono, brak)', () => {
    const id = addAlbum(db, sampleAlbum({ genres: [] }));
    expect(getAlbum(db, id)?.genres).toEqual([]);
  });

  test('updateAlbum zmienia gatunki, gdy podane, i ustawia znacznik zmiany', () => {
    const id = addAlbum(db, sampleAlbum({ genres: ['rock'] }), 1000);
    expect(getAlbum(db, id)?.updatedAt).toBeNull();
    updateAlbum(db, id, { title: 'X', year: null, label: null, notes: null, format: 'CD' }, 5000);
    expect(getAlbum(db, id)).toMatchObject({ genres: ['rock'], updatedAt: 5000 });
    updateAlbum(db, id, { title: 'X', year: null, label: null, notes: null, format: 'CD', genres: [] }, 6000);
    expect(getAlbum(db, id)?.genres).toEqual([]);
  });
});

test('listShelf podaje gatunki i tytuły utworów w kolejności płyty (filtry i szukanie po utworze)', () => {
  addAlbum(
    db,
    sampleAlbum({
      genres: ['rock'],
      tracks: [
        { discNo: 2, position: 1, title: 'Druga płyta' },
        { position: 2, title: 'Something' },
        { position: 1, title: 'Come Together' },
      ],
    }),
  );
  addAlbum(db, sampleAlbum({ mbid: 'x', title: 'Bez', genres: null, tracks: [] }));
  const [abbey, bez] = listShelf(db);
  expect(abbey.genres).toEqual(['rock']);
  expect(abbey.trackTitles).toEqual(['Come Together', 'Something', 'Druga płyta']);
  expect(bez.genres).toBeNull();
  expect(bez.trackTitles).toEqual([]);
});

describe('upsertArtist: pliki i łączenie po nazwie', () => {
  const withArtist = (artist: NewAlbum['artists'][number]['artist'], overrides: Partial<NewAlbum> = {}) =>
    sampleAlbum({ artists: [{ artist }], ...overrides });

  test('nowe zdjęcie artysty zastępuje stare, a stary plik trafia do onReplacedFile po zapisie', () => {
    addAlbum(db, withArtist({ mbid: 'art-beatles', name: 'The Beatles', imagePath: 'file:///old.jpg' }));
    const replaced: string[] = [];
    addAlbum(
      db,
      withArtist({ mbid: 'art-beatles', name: 'The Beatles', imagePath: 'file:///new.jpg' }, { title: 'Help!' }),
      Date.now(),
      (p) => replaced.push(p),
    );
    expect(replaced).toEqual(['file:///old.jpg']);
    expect(listShelf(db).map((i) => i.artistImagePath)).toEqual(['file:///new.jpg', 'file:///new.jpg']);
  });

  test('to samo zdjęcie (artysta znany z bazy) nie jest zgłaszane do usunięcia', () => {
    addAlbum(db, withArtist({ mbid: 'art-beatles', name: 'The Beatles', imagePath: 'file:///same.jpg' }));
    const replaced: string[] = [];
    addAlbum(
      db,
      withArtist({ mbid: 'art-beatles', name: 'The Beatles', imagePath: 'file:///same.jpg' }, { title: 'Help!' }),
      Date.now(),
      (p) => replaced.push(p),
    );
    expect(replaced).toEqual([]);
  });

  test('przy duplikacie płyty nic nie jest zgłaszane', () => {
    addAlbum(db, withArtist({ mbid: 'art-beatles', name: 'The Beatles', imagePath: 'file:///old.jpg' }, { mbid: 'r1' }));
    const replaced: string[] = [];
    expect(() =>
      addAlbum(
        db,
        withArtist({ mbid: 'art-beatles', name: 'The Beatles', imagePath: 'file:///new.jpg' }, { mbid: 'r1' }),
        Date.now(),
        (p) => replaced.push(p),
      ),
    ).toThrow(DuplicateAlbumError);
    expect(replaced).toEqual([]);
  });

  test('ręczny artysta o tej samej nazwie (wielkość liter, ogonki) trafia do istniejącego', () => {
    addAlbum(db, withArtist({ mbid: 'art-mt', name: 'Myslovitz' }));
    addAlbum(db, withArtist({ name: 'MYSŁOVITZ' }, { source: 'MANUAL', title: 'Korova' }));
    expect(count(db, 'artists')).toBe(1);
    expect(listShelf(db).map((i) => i.artistCredit)).toEqual(['Myslovitz', 'Myslovitz']);
  });

  test('dwie ręczne płyty tego samego artysty mają jednego artystę', () => {
    addAlbum(db, withArtist({ name: 'Kult' }, { source: 'MANUAL', title: 'A' }));
    addAlbum(db, withArtist({ name: 'kult ' }, { source: 'MANUAL', title: 'B' }));
    expect(count(db, 'artists')).toBe(1);
  });

  test('artysta z MusicBrainz przejmuje ręcznego o tej samej nazwie', () => {
    addAlbum(db, withArtist({ name: 'Kult' }, { source: 'MANUAL', title: 'A' }));
    const id = addAlbum(db, withArtist({ mbid: 'art-kult', name: 'Kult' }, { title: 'B' }));
    // Artysta z MusicBrainz przejął ręczny wiersz (nadal jeden artysta).
    expect(count(db, 'artists')).toBe(1);
    const manual = addAlbum(db, withArtist({ name: 'Kult' }, { source: 'MANUAL', title: 'C' }));
    expect(getAlbum(db, manual)?.artists[0].mbid).toBe('art-kult');
    expect(getAlbum(db, id)?.artists[0].mbid).toBe('art-kult');
  });

  test('artysta z MusicBrainz nie przejmuje innego artysty z MusicBrainz o tej samej nazwie', () => {
    addAlbum(db, withArtist({ mbid: 'art-a', name: 'Nirvana' }, { title: 'A' }));
    addAlbum(db, withArtist({ mbid: 'art-b', name: 'Nirvana' }, { title: 'B' }));
    expect(count(db, 'artists')).toBe(2);
  });
});

describe('winyl: strony i obroty, format Inne', () => {
  const edit = { title: 'X', year: null, label: null, notes: null, format: 'VINYL' as const };

  test('addAlbum zapisuje strony utworów i obroty z flagą „szacowane”', () => {
    const id = addAlbum(
      db,
      sampleAlbum({
        format: 'VINYL',
        speed: 45,
        speedGuessed: true,
        tracks: [
          { position: 1, side: 'A', title: 'A1' },
          { position: 2, side: 'B', title: 'B1' },
        ],
      }),
    );
    const album = getAlbum(db, id)!;
    expect(album).toMatchObject({ format: 'VINYL', speed: 45, speedGuessed: true });
    expect(album.tracks.map((t) => t.side)).toEqual(['A', 'B']);
  });

  test('bez stron i obrotów: null i false', () => {
    const id = addAlbum(db, sampleAlbum({ format: 'OTHER' }));
    const album = getAlbum(db, id)!;
    expect(album).toMatchObject({ format: 'OTHER', speed: null, speedGuessed: false });
    expect(album.tracks[0].side).toBeNull();
    expect(listShelf(db)[0].format).toBe('OTHER');
  });

  test('updateAlbum: podane obroty kasują flagę „szacowane”, pominięte zostają; strony z nowych utworów', () => {
    const id = addAlbum(db, sampleAlbum({ format: 'VINYL', speed: 33, speedGuessed: true }));
    updateAlbum(db, id, edit);
    expect(getAlbum(db, id)).toMatchObject({ speed: 33, speedGuessed: true });
    updateAlbum(db, id, { ...edit, speed: 45, tracks: [{ position: 1, side: 'C', title: 'C1' }] });
    const album = getAlbum(db, id)!;
    expect(album).toMatchObject({ speed: 45, speedGuessed: false });
    expect(album.tracks[0].side).toBe('C');
    updateAlbum(db, id, { ...edit, speed: null });
    expect(getAlbum(db, id)).toMatchObject({ speed: null, speedGuessed: false });
  });
});

describe('ulubione i dane wydania', () => {
  test('addAlbum zapisuje ulubione, numer katalogowy i kraj; getAlbum i listShelf je zwracają', () => {
    const id = addAlbum(db, sampleAlbum({ favorite: true, catalogNumber: 'PCS 7088', country: 'GB' }));
    expect(getAlbum(db, id)).toMatchObject({ favorite: true, catalogNumber: 'PCS 7088', country: 'GB' });
    expect(listShelf(db)[0].favorite).toBe(true);
  });

  test('bez tych pól: nie ulubiona, numer i kraj null (nie sprawdzano)', () => {
    const id = addAlbum(db, sampleAlbum());
    expect(getAlbum(db, id)).toMatchObject({ favorite: false, catalogNumber: null, country: null });
  });

  test('setFavorite przełącza serduszko i ustawia znacznik zmiany', () => {
    const id = addAlbum(db, sampleAlbum(), 1000);
    setFavorite(db, id, true, 5000);
    expect(getAlbum(db, id)).toMatchObject({ favorite: true, updatedAt: 5000 });
    setFavorite(db, id, false, 6000);
    expect(getAlbum(db, id)).toMatchObject({ favorite: false, updatedAt: 6000 });
  });

  test('updateAlbum zmienia numer i kraj, gdy podane; pominięte zostają', () => {
    const id = addAlbum(db, sampleAlbum({ catalogNumber: 'A1', country: 'PL', favorite: true }));
    const base = { title: 'Abbey Road', year: 1969, label: null, notes: null, format: 'CD' as const };
    updateAlbum(db, id, base);
    expect(getAlbum(db, id)).toMatchObject({ catalogNumber: 'A1', country: 'PL', favorite: true });
    updateAlbum(db, id, { ...base, catalogNumber: 'B2', country: null });
    expect(getAlbum(db, id)).toMatchObject({ catalogNumber: 'B2', country: null, favorite: true });
  });
});

describe('wykonawcy utworów', () => {
  const compilation = (artistCredit?: string | null) => ({
    mbid: 'va',
    source: 'MUSICBRAINZ' as const,
    title: 'Składanka',
    artists: [{ artist: { name: 'Various Artists' } }],
    tracks: [
      { position: 1, title: 'Arahja', artistCredit },
      { position: 2, title: 'Outro', artistCredit: artistCredit === undefined ? undefined : '' },
    ],
  });
  const edit = { title: 'S', year: null, label: null, notes: null, format: 'CD' as const };

  test('zapis, odczyt i lista półki', () => {
    const db = createTestDb();
    const id = addAlbum(db, compilation('Kult'));
    expect(getAlbum(db, id)!.tracks.map((t) => t.artistCredit)).toEqual(['Kult', '']);
    expect(listShelf(db)[0].trackArtists).toEqual(['Kult', null]);
  });

  test('edycja utworów: sprawdzona płyta zostaje sprawdzona, niesprawdzona nadal czeka na uzupełnienie', () => {
    const db = createTestDb();
    const id = addAlbum(db, compilation('Kult'));
    updateAlbum(db, id, { ...edit, tracks: [{ position: 1, title: 'Arahja' }] });
    expect(getAlbum(db, id)!.tracks[0].artistCredit).toBe('');

    const other = addAlbum(db, { ...compilation(), mbid: 'va2' });
    updateAlbum(db, other, {
      ...edit,
      tracks: [
        { position: 1, title: 'Arahja' },
        { position: 2, title: 'Baranek', artistCredit: 'Kult' },
      ],
    });
    expect(getAlbum(db, other)!.tracks.map((t) => t.artistCredit)).toEqual([null, 'Kult']);
  });
});

describe('forma sortowania artysty', () => {
  const add = (title: string, artists: NewAlbum['artists'], source: NewAlbum['source'] = 'MUSICBRAINZ') =>
    addAlbum(db, { source, title, artists, tracks: [] });
  const beatles = { mbid: 'a-beatles', name: 'The Beatles', sortName: 'Beatles, The' };

  test('listShelf: kolejność po formie z MusicBrainz, artyści płyty osobno', () => {
    add('Harvest', [{ artist: { mbid: 'a-young', name: 'Neil Young', sortName: 'Young, Neil' } }]);
    add('Kult', [{ artist: { name: 'Kult' } }], 'MANUAL');
    add('Help!', [{ artist: beatles }]);
    add('Under Pressure', [
      { artist: { mbid: 'a-queen', name: 'Queen', sortName: 'Queen' }, joinPhrase: ' & ' },
      { artist: { mbid: 'a-bowie', name: 'David Bowie', sortName: 'Bowie, David' } },
    ]);
    const shelf = listShelf(db);
    expect(shelf.map((i) => i.title)).toEqual(['Help!', 'Kult', 'Under Pressure', 'Harvest']);
    expect(shelf[2]).toMatchObject({
      artistCredit: 'Queen & David Bowie',
      artistSort: 'Queen & Bowie, David',
      artists: [{ name: 'Queen' }, { name: 'David Bowie', sortName: 'Bowie, David' }],
    });
  });

  test('zmiana nazwy artysty kasuje starą formę sortowania, sama pisownia ją zostawia', () => {
    const id = add('Demo', [{ artist: beatles }], 'MANUAL');
    const edit = (artistName: string) =>
      updateAlbum(db, id, { title: 'Demo', artistName, year: null, label: null, notes: null, format: 'CD' });
    edit('the beatles');
    expect(listShelf(db)[0].artistSort).toBe('Beatles, The');
    edit('Kult');
    expect(listShelf(db)[0].artistSort).toBe('Kult');
  });
});
