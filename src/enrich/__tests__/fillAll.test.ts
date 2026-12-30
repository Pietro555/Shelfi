import { albums } from '@/db/schema';
import { createTestDb } from '@/db/testing/testDb';
import { appLog } from '@/log/log';
import { NetworkError } from '@/musicbrainz/client';
import { addAlbum, getAlbum } from '@/shelf/repository';
import type { NewAlbum } from '@/shelf/types';

import { createFillAllRunner, fillAll, fillAllMessage, type FillAllDeps } from '../fillAll';

const base = (n: string, over: Partial<NewAlbum> = {}): NewAlbum => ({
  mbid: `r${n}`,
  releaseGroupMbid: `g${n}`,
  source: 'MUSICBRAINZ',
  title: `T${n}`,
  artists: [{ artist: { mbid: `a${n}`, name: `A${n}` } }],
  tracks: [{ position: 1, title: 'Utwór' }],
  ...over,
});

function setup() {
  const db = createTestDb();
  const deps: FillAllDeps = {
    downloadCover: jest.fn(async () => '/cover.jpg'),
    discardCover: jest.fn(),
    findDiscImage: jest.fn(async () => 'https://caa/x'),
    downloadDiscImage: jest.fn(async () => '/disc.jpg'),
    getRelease: jest.fn(async (mbid: string) => ({
      ...base('x'),
      mbid,
      genres: ['pop'],
      catalogNumber: 'KAT-1',
      country: 'PL',
      speed: 33 as const,
      tracks: [{ position: 1, title: 'Utwór', side: 'A', artistCredit: 'Kult' }],
    })),
    getReleaseGroupGenres: jest.fn(async () => [{ name: 'rock', count: 3 }]),
    getReleaseGroupLinks: jest.fn(async () => ({ spotifyUrl: 'https://sp', youtubeUrl: 'https://yt' })),
    fetchBio: jest.fn(async () => ({
      bio: 'Opis',
      bioLang: 'pl' as const,
      bioSourceUrl: 'https://pl',
      imageUrl: 'https://img',
    })),
    downloadArtistImage: jest.fn(async () => '/artist.jpg'),
  };
  return { db, deps };
}

test('jeden przebieg uzupełnia wszystko, a wydanie jest pobierane tylko raz', async () => {
  const { db, deps } = setup();
  const id = addAlbum(db, base('1', { format: 'VINYL' }));
  const steps: string[] = [];
  const result = await fillAll(db, deps, (p) => steps.push(`${p.label} ${p.done}/${p.total}`));
  expect(getAlbum(db, id)).toMatchObject({
    coverPath: '/cover.jpg',
    discImagePath: '/disc.jpg',
    genres: ['rock'],
    spotifyUrl: 'https://sp',
    catalogNumber: 'KAT-1',
    country: 'PL',
    speed: 33,
  });
  expect(getAlbum(db, id)!.tracks[0]).toMatchObject({ side: 'A', artistCredit: 'Kult' });
  expect(getAlbum(db, id)!.artists[0]).toMatchObject({ bio: 'Opis', imagePath: '/artist.jpg' });
  expect(deps.getRelease).toHaveBeenCalledTimes(1);
  expect(steps).toContain('Okładki 1/1');
  expect(steps).toContain('Artyści 0/1');
  expect(result).toMatchObject({ failed: [], stopped: false });
  expect(fillAllMessage(result)).toBe(
    'Uzupełniono: okładki 1, zdjęcia płyt 1, numer i kraj 1, wykonawcy utworów 1, strony winyli 1, gatunki i linki 1, artyści 1.',
  );
});

test('nic do uzupełnienia', async () => {
  const { db, deps } = setup();
  expect(fillAllMessage(await fillAll(db, deps, () => {}))).toBe('Nie znalazłem nowych danych do uzupełnienia.');
});

test('błąd jednej rzeczy nie zatrzymuje reszty i trafia do podsumowania', async () => {
  const { db, deps } = setup();
  const id = addAlbum(db, base('1'));
  (deps.findDiscImage as jest.Mock).mockRejectedValue(new Error('HTTP 500'));
  const result = await fillAll(db, deps, () => {});
  expect(getAlbum(db, id)!.genres).toEqual(['rock']);
  expect(fillAllMessage(result)).toContain('Nie udało się: zdjęcia płyt 1. Szczegóły są w Logach.');
  expect(appLog.entries().at(-1)?.text).toBe('Zdjęcia płyt: nieudane 1, ostatni błąd: HTTP 500');
});

test('brak połączenia: krótki komunikat bez tekstu wyjątku', async () => {
  jest.useFakeTimers();
  const { db, deps } = setup();
  addAlbum(db, base('1'));
  addAlbum(db, base('2'));
  const error = new NetworkError('java.net.SocketTimeoutException: failed to connect');
  (deps.downloadDiscImage as jest.Mock).mockRejectedValue(error);
  const run = fillAll(db, deps, () => {});
  await jest.advanceTimersByTimeAsync(120_000);
  jest.useRealTimers();
  const text = fillAllMessage(await run);
  expect(text).toContain(
    'Nie udało się: zdjęcia płyt 2 (brak połączenia z serwerem okładek). Spróbuj ponownie później.',
  );
  expect(text).not.toContain('java');
});

test('zdjęcie pobrane w międzyczasie przez kolejkę nie jest pobierane drugi raz przy ponowieniu', async () => {
  jest.useFakeTimers();
  const { db, deps } = setup();
  const id = addAlbum(db, base('1'));
  (deps.findDiscImage as jest.Mock).mockImplementationOnce(async () => {
    db.update(albums).set({ discImagePath: '/z-kolejki.jpg' }).run();
    throw new NetworkError('nie odpowiada');
  });
  const run = fillAll(db, deps, () => {});
  await jest.advanceTimersByTimeAsync(120_000);
  jest.useRealTimers();
  expect((await run).failed).toEqual([]);
  expect(deps.findDiscImage).toHaveBeenCalledTimes(1);
  expect(getAlbum(db, id)!.discImagePath).toBe('/z-kolejki.jpg');
});

test('przerwanie kończy po bieżącej płycie, a to, co pobrano, zostaje', async () => {
  const { db, deps } = setup();
  addAlbum(db, base('1'));
  addAlbum(db, base('2'));
  let stop = false;
  (deps.downloadCover as jest.Mock).mockImplementation(async () => {
    stop = true;
    return '/cover.jpg';
  });
  const result = await fillAll(
    db,
    deps,
    () => {},
    () => stop,
  );
  expect(deps.downloadCover).toHaveBeenCalledTimes(1);
  expect(deps.findDiscImage).not.toHaveBeenCalled();
  expect(result.stopped).toBe(true);
  expect(fillAllMessage(result)).toBe('Przerwano. Uzupełniono: okładki 1.');
});

test('runner: jeden przebieg naraz, postęp i wynik zostają po wyjściu z ekranu, „Przerwij” działa', async () => {
  const { db, deps } = setup();
  addAlbum(db, base('1'));
  addAlbum(db, base('2'));
  const runner = createFillAllRunner();
  (deps.downloadCover as jest.Mock).mockImplementation(async () => {
    runner.stop();
    return '/cover.jpg';
  });
  const a = runner.start(db, deps);
  const b = runner.start(db, deps);
  expect(runner.getSnapshot().running).toBe(true);
  await Promise.all([a, b]);
  expect(deps.downloadCover).toHaveBeenCalledTimes(1);
  expect(runner.getSnapshot()).toMatchObject({
    running: false,
    progress: null,
    message: 'Przerwano. Uzupełniono: okładki 1.',
  });
});

test('runner: nieoczekiwany błąd trafia do komunikatu', async () => {
  const { deps } = setup();
  const runner = createFillAllRunner();
  await runner.start(null as never, deps);
  expect(runner.getSnapshot().running).toBe(false);
  expect(runner.getSnapshot().message).toMatch(/^Coś poszło nie tak/);
});
