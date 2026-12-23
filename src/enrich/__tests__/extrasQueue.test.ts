import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';
import { collectionStamp } from '@/backupReminder/plan';
import { NetworkError } from '@/musicbrainz/client';
import { OfflineError } from '@/offline/offlineMode';
import type { KeyValueStore } from '@/settings/kvStore';
import { addAlbum, deleteAlbum, getAlbum, updateAlbum } from '@/shelf/repository';
import type { NewAlbum } from '@/shelf/types';

import { createExtrasQueue, type ExtrasQueueDeps } from '../extrasQueue';

function memoryStore(): KeyValueStore & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return { data, getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) };
}

const newAlbum = (n: string, over: Partial<NewAlbum> = {}): NewAlbum => ({
  mbid: `r${n}`,
  releaseGroupMbid: `g${n}`,
  source: 'MUSICBRAINZ',
  title: `T${n}`,
  coverPath: `/c${n}.jpg`,
  genres: ['z wydania'],
  artists: [{ artist: { mbid: `a${n}`, name: `Artysta ${n}` } }],
  tracks: [],
  ...over,
});

function setup() {
  const db: ShelfDb = createTestDb();
  const kv = memoryStore();
  const deleted: string[] = [];
  const deps: ExtrasQueueDeps = {
    downloadCover: jest.fn(async () => '/cover.jpg'),
    findDiscImage: jest.fn(async (mbid: string) => `https://caa/${mbid}`),
    downloadDiscImage: jest.fn(async () => '/disc.jpg'),
    fetchReleaseGroupGenres: jest.fn(async () => [{ name: 'rock', count: 5 }]),
    fetchReleaseGroupLinks: jest.fn(async () => ({ spotifyUrl: 'https://sp', youtubeUrl: 'https://yt' })),
    fetchBio: jest.fn(async () => ({
      bio: 'Opis',
      bioLang: 'pl' as const,
      bioSourceUrl: 'https://pl',
      imageUrl: 'https://img',
    })),
    downloadArtistImage: jest.fn(async () => '/artist.jpg'),
    deleteFile: (p) => deleted.push(p),
    isOffline: () => false,
  };
  const add = (n: string, over?: Partial<NewAlbum>) => {
    const album = newAlbum(n, over);
    return { id: addAlbum(db, album), album };
  };
  return { db, kv, deps, deleted, add };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('uzupełnia zdjęcie płyty, gatunki, linki oraz opis i zdjęcie artysty; potem kolejka jest pusta', async () => {
  const { db, kv, deps, add } = setup();
  const { id, album } = add('1');
  const queue = createExtrasQueue(kv);
  queue.start(db, deps);
  queue.add(id, album);
  expect(queue.getSnapshot()).toBe(1);
  await queue.idle();
  expect(getAlbum(db, id)).toMatchObject({
    coverPath: '/c1.jpg',
    discImagePath: '/disc.jpg',
    genres: ['rock'],
    spotifyUrl: 'https://sp',
    youtubeUrl: 'https://yt',
  });
  expect(getAlbum(db, id)!.artists[0]).toMatchObject({ bio: 'Opis', bioLang: 'pl', imagePath: '/artist.jpg' });
  expect(deps.downloadCover).not.toHaveBeenCalled();
  expect(queue.getSnapshot()).toBe(0);
});

test('kolejka przetrwa zamknięcie aplikacji: niedokończona płyta uzupełnia się po następnym starcie', async () => {
  const { db, kv, deps, add } = setup();
  const { id, album } = add('1');
  createExtrasQueue(kv).add(id, album); // bez `start` – aplikacja zamknięta przed uzupełnieniem
  const next = createExtrasQueue(kv);
  expect(next.getSnapshot()).toBe(1);
  next.start(db, deps);
  await next.idle();
  expect(getAlbum(db, id)!.genres).toEqual(['rock']);
  expect(createExtrasQueue(kv).getSnapshot()).toBe(0);
});

test('przeciążony serwer (503): gotowe kroki się nie powtarzają, reszta czeka 10 s i dokańcza się sama', async () => {
  const { db, kv, deps, add } = setup();
  const { id, album } = add('1');
  (deps.fetchReleaseGroupLinks as jest.Mock).mockRejectedValueOnce(new NetworkError('503', true));
  const queue = createExtrasQueue(kv);
  queue.start(db, deps);
  queue.add(id, album);
  await queue.idle();
  expect(getAlbum(db, id)).toMatchObject({ genres: ['rock'], spotifyUrl: null });
  expect(queue.getSnapshot()).toBe(1);
  await jest.advanceTimersByTimeAsync(9_000);
  expect(deps.fetchReleaseGroupLinks).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(1_000);
  await queue.idle();
  expect(getAlbum(db, id)!.spotifyUrl).toBe('https://sp');
  expect(deps.fetchReleaseGroupGenres).toHaveBeenCalledTimes(1);
  expect(queue.getSnapshot()).toBe(0);
});

test('brak sieci: pierwsza próba już po 3 s, kolejne przerwy rosną najwyżej do 30 s, a nowa płyta ich nie skraca', async () => {
  const { db, kv, deps, add } = setup();
  const { id, album } = add('1');
  (deps.findDiscImage as jest.Mock).mockRejectedValue(new NetworkError());
  const queue = createExtrasQueue(kv);
  queue.start(db, deps);
  queue.add(id, album);
  await queue.idle();
  await jest.advanceTimersByTimeAsync(3_000);
  expect(deps.findDiscImage).toHaveBeenCalledTimes(2);
  const second = add('2');
  queue.add(second.id, second.album);
  await jest.advanceTimersByTimeAsync(5_000);
  expect(deps.findDiscImage).toHaveBeenCalledTimes(2);
  await jest.advanceTimersByTimeAsync(1_000);
  expect(deps.findDiscImage).toHaveBeenCalledTimes(3);
  await jest.advanceTimersByTimeAsync(12_000 + 24_000 + 30_000 + 30_000);
  expect((deps.findDiscImage as jest.Mock).mock.calls.filter(([mbid]) => mbid === 'r1').length).toBeGreaterThan(3);
  const calls = (deps.findDiscImage as jest.Mock).mock.calls.length;
  await jest.advanceTimersByTimeAsync(30_000);
  expect((deps.findDiscImage as jest.Mock).mock.calls.length).toBe(calls + 1);
});

test('tryb offline: nic nie pobiera, a po wyłączeniu `wake` rusza od razu', async () => {
  const { db, kv, deps, add } = setup();
  const { id, album } = add('1');
  let offline = true;
  const queue = createExtrasQueue(kv);
  queue.start(db, { ...deps, isOffline: () => offline });
  queue.add(id, album);
  await queue.idle();
  expect(deps.findDiscImage).not.toHaveBeenCalled();
  offline = false;
  queue.wake();
  await queue.idle();
  expect(queue.getSnapshot()).toBe(0);
});

test('tryb offline włączony w trakcie: krok zostaje w kolejce', async () => {
  const { db, kv, deps, add } = setup();
  const { id, album } = add('1');
  (deps.fetchReleaseGroupGenres as jest.Mock).mockRejectedValueOnce(new OfflineError());
  const queue = createExtrasQueue(kv);
  queue.start(db, deps);
  queue.add(id, album);
  await queue.idle();
  expect(queue.getSnapshot()).toBe(1);
  queue.wake();
  await queue.idle();
  expect(getAlbum(db, id)!.genres).toEqual(['rock']);
});

test('trwały błąd (np. HTTP 404) jest porzucany po 3 próbach i nie blokuje reszty', async () => {
  const { db, kv, deps, add } = setup();
  const { id, album } = add('1');
  (deps.findDiscImage as jest.Mock).mockRejectedValue(new Error('HTTP 404'));
  const queue = createExtrasQueue(kv);
  queue.start(db, deps);
  queue.add(id, album);
  await queue.idle();
  await jest.advanceTimersByTimeAsync(10_000);
  await jest.advanceTimersByTimeAsync(20_000);
  expect(deps.findDiscImage).toHaveBeenCalledTimes(3);
  expect(getAlbum(db, id)).toMatchObject({ discImagePath: null, genres: ['rock'], spotifyUrl: 'https://sp' });
  expect(queue.getSnapshot()).toBe(0);
});

test('gatunki zmienione ręcznie w międzyczasie zostają', async () => {
  const { db, kv, deps, add } = setup();
  const { id, album } = add('1');
  const queue = createExtrasQueue(kv);
  queue.add(id, album);
  updateAlbum(db, id, { title: 'T1', year: null, label: null, notes: null, format: 'CD', genres: ['moje'] });
  queue.start(db, deps);
  await queue.idle();
  expect(getAlbum(db, id)!.genres).toEqual(['moje']);
});

test('brak gatunków w MusicBrainz: zostają gatunki wydania, a bez nich zapisuje „sprawdzone, brak”', async () => {
  const { db, kv, deps, add } = setup();
  (deps.fetchReleaseGroupGenres as jest.Mock).mockResolvedValue([]);
  const a = add('1');
  const b = add('2', { genres: null });
  const queue = createExtrasQueue(kv);
  queue.start(db, deps);
  queue.add(a.id, a.album);
  queue.add(b.id, b.album);
  await queue.idle();
  expect(getAlbum(db, a.id)!.genres).toEqual(['z wydania']);
  expect(getAlbum(db, b.id)!.genres).toEqual([]);
});

test('płyta usunięta z półki: znika z kolejki, a pobrany w trakcie plik jest kasowany', async () => {
  const { db, kv, deps, deleted, add } = setup();
  const a = add('1');
  const b = add('2');
  const queue = createExtrasQueue(kv);
  queue.add(a.id, a.album);
  queue.add(b.id, b.album);
  deleteAlbum(db, a.id);
  (deps.downloadDiscImage as jest.Mock).mockImplementationOnce(async () => {
    deleteAlbum(db, b.id);
    return '/late.jpg';
  });
  queue.start(db, deps);
  await queue.idle();
  // Zdjęcie płyty i zdjęcie artysty idą równolegle: oba pliki przyszły po usunięciu, oba są kasowane.
  expect([...deleted].sort()).toEqual(['/artist.jpg', '/late.jpg']);
  expect(deps.fetchReleaseGroupGenres).not.toHaveBeenCalled();
  expect(queue.getSnapshot()).toBe(0);
});

test('znany artysta z opisem i zdjęciem nie jest pobierany ponownie', async () => {
  const { db, kv, deps, add } = setup();
  const artists = [{ artist: { mbid: 'a1', name: 'Artysta 1', bio: 'Stary opis', imagePath: '/mam.jpg' } }];
  const { id, album } = add('1', { artists });
  const queue = createExtrasQueue(kv);
  queue.start(db, deps);
  queue.add(id, album);
  await queue.idle();
  expect(deps.fetchBio).not.toHaveBeenCalled();
  expect(getAlbum(db, id)!.artists[0].bio).toBe('Stary opis');
});

test('brak okładki przy dodawaniu: jedna dodatkowa próba w tle', async () => {
  const { db, kv, deps, add } = setup();
  const { id, album } = add('1', { coverPath: null });
  const queue = createExtrasQueue(kv);
  queue.start(db, deps);
  queue.add(id, album);
  await queue.idle();
  expect(getAlbum(db, id)!.coverPath).toBe('/cover.jpg');
  expect(deps.downloadCover).toHaveBeenCalledTimes(1);
});

test('zawieszone pobieranie obrazu: po minucie kolejna próba, a spóźniony plik jest kasowany', async () => {
  const { db, kv, deps, deleted, add } = setup();
  const { id, album } = add('1', { coverPath: null });
  let finish!: (p: string) => void;
  (deps.downloadCover as jest.Mock).mockImplementationOnce(() => new Promise((r) => (finish = r)));
  const queue = createExtrasQueue(kv);
  queue.start(db, deps);
  queue.add(id, album);
  await jest.advanceTimersByTimeAsync(60_000);
  await jest.advanceTimersByTimeAsync(10_000);
  expect(getAlbum(db, id)!.coverPath).toBe('/cover.jpg');
  finish('/late.jpg');
  await jest.advanceTimersByTimeAsync(0);
  expect(deleted).toEqual(['/late.jpg']);
});

test('uszkodzony zapis kolejki jest pomijany', () => {
  const kv = memoryStore();
  createExtrasQueue(kv).add('x', newAlbum('1'));
  const key = Object.keys(kv.data)[0];
  kv.data[key] = '[1,{"albumId":5}';
  expect(createExtrasQueue(kv).getSnapshot()).toBe(0);
  kv.data[key] = '[1,{"albumId":5}]';
  expect(createExtrasQueue(kv).getSnapshot()).toBe(0);
});

test('uzupełnione dane liczą się jako zmiana do kopii zapasowej, a brak nowych danych nie', async () => {
  const { db, kv, deps, add } = setup();
  const { id, album } = add('1');
  const stamp = collectionStamp(db);
  jest.setSystemTime(Date.now() + 60_000);
  const nothing: ExtrasQueueDeps = {
    ...deps,
    findDiscImage: async () => null,
    fetchReleaseGroupGenres: async () => [],
    fetchReleaseGroupLinks: async () => ({ spotifyUrl: null, youtubeUrl: null }),
    fetchBio: async () => null,
  };
  const queue = createExtrasQueue(kv);
  queue.start(db, nothing);
  queue.add(id, album);
  await queue.idle();
  expect(collectionStamp(db)).toEqual(stamp);
  for (const only of ['findDiscImage', 'fetchReleaseGroupGenres', 'fetchReleaseGroupLinks', 'fetchBio'] as const) {
    const before = collectionStamp(db).lastChange;
    jest.setSystemTime(Date.now() + 60_000);
    queue.start(db, { ...nothing, [only]: deps[only] });
    queue.add(id, album);
    await queue.idle();
    expect(collectionStamp(db).lastChange).toBeGreaterThan(before);
  }
});

describe('obrazy, których nie udało się pobrać za pierwszym razem', () => {
  test('okładka: błąd serwera nie jest „brakiem okładki” – kolejka próbuje dalej, a dane idą swoim torem', async () => {
    const { db, kv, deps, add } = setup();
    const { id, album } = add('1', { coverPath: null });
    (deps.downloadCover as jest.Mock)
      .mockRejectedValueOnce(new NetworkError('HTTP 503', true))
      .mockRejectedValueOnce(new NetworkError('HTTP 503', true));
    const queue = createExtrasQueue(kv);
    queue.start(db, deps);
    queue.add(id, album);
    await queue.idle();
    expect(getAlbum(db, id)).toMatchObject({ coverPath: null, discImagePath: '/disc.jpg', genres: ['rock'] });
    expect(queue.getSnapshot()).toBe(1);
    await jest.advanceTimersByTimeAsync(10_000);
    await jest.advanceTimersByTimeAsync(20_000);
    expect(getAlbum(db, id)!.coverPath).toBe('/cover.jpg');
    expect(queue.getSnapshot()).toBe(0);
  });

  test('zdjęcie artysty: opis zapisuje się od razu, a samo zdjęcie jest ponawiane', async () => {
    const { db, kv, deps, add } = setup();
    const { id, album } = add('1');
    (deps.downloadArtistImage as jest.Mock).mockRejectedValueOnce(new NetworkError('HTTP 429', true));
    const queue = createExtrasQueue(kv);
    queue.start(db, deps);
    queue.add(id, album);
    await queue.idle();
    expect(getAlbum(db, id)!.artists[0]).toMatchObject({ bio: 'Opis', imagePath: null });
    await jest.advanceTimersByTimeAsync(10_000);
    expect(getAlbum(db, id)!.artists[0].imagePath).toBe('/artist.jpg');
  });

  test('artysta znany z opisu, ale bez zdjęcia, dostaje zdjęcie przy kolejnej płycie; opis zostaje', async () => {
    const { db, kv, deps, add } = setup();
    const { id, album } = add('1', { artists: [{ artist: { mbid: 'a1', name: 'Artysta 1', bio: 'Stary opis' } }] });
    const queue = createExtrasQueue(kv);
    queue.start(db, deps);
    queue.add(id, album);
    await queue.idle();
    expect(getAlbum(db, id)!.artists[0]).toMatchObject({ bio: 'Stary opis', imagePath: '/artist.jpg' });
  });

  test('obrazy i dane idą równolegle: wolne pobieranie okładek nie wstrzymuje artystów', async () => {
    const { db, kv, deps, add } = setup();
    const { id, album } = add('1', { coverPath: null });
    (deps.downloadCover as jest.Mock).mockImplementationOnce(() => new Promise(() => {}));
    const queue = createExtrasQueue(kv);
    queue.start(db, deps);
    queue.add(id, album);
    await jest.advanceTimersByTimeAsync(0);
    expect(getAlbum(db, id)).toMatchObject({ genres: ['rock'], spotifyUrl: 'https://sp' });
    expect(getAlbum(db, id)!.artists[0].imagePath).toBe('/artist.jpg');
  });

  test('stale psująca się okładka jednej płyty nie blokuje pozostałych', async () => {
    const { db, kv, deps, add } = setup();
    const bad = add('1', { coverPath: null });
    const good = add('2', { coverPath: null });
    (deps.downloadCover as jest.Mock).mockImplementation(async (urls: string[]) => {
      if (urls[0].includes('/r1/')) throw new NetworkError('HTTP 500', true);
      return '/c2.jpg';
    });
    const queue = createExtrasQueue(kv);
    queue.start(db, deps);
    queue.add(bad.id, bad.album);
    queue.add(good.id, good.album);
    await queue.idle();
    expect(getAlbum(db, good.id)!.coverPath).toBe('/c2.jpg');
    expect(queue.getSnapshot()).toBe(1);
  });

  test('kolejka zapisana przez wcześniejszą wersję (jeden licznik błędów) nadal działa', async () => {
    const { db, kv, deps, add } = setup();
    const { id } = add('1', { coverPath: null });
    createExtrasQueue(kv).add('x', newAlbum('9'));
    const key = Object.keys(kv.data)[0];
    kv.data[key] = JSON.stringify([{ albumId: id, steps: ['cover'], genres: null, failures: 1 }]);
    const queue = createExtrasQueue(kv);
    queue.start(db, deps);
    await queue.idle();
    expect(getAlbum(db, id)!.coverPath).toBe('/cover.jpg');
  });
});
