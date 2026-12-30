import { createTestDb } from '@/db/testing/testDb';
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
  expect(result).toMatchObject({ failed: 0, stopped: false });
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
  expect(fillAllMessage(result)).toContain('Nie udało się: 1 (HTTP 500).');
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
