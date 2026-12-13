import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';
import { addAlbum, getAlbum } from '@/shelf/repository';
import type { NewAlbum } from '@/shelf/types';

import { detailsFillMessage, fillMissingDetails, type DetailsDeps } from '../fillMissingDetails';

let db: ShelfDb;
beforeEach(() => {
  db = createTestDb();
});

const mbAlbum = (mbid: string, over: Partial<NewAlbum> = {}): NewAlbum => ({
  mbid,
  releaseGroupMbid: `rg-${mbid}`,
  source: 'MUSICBRAINZ',
  title: mbid,
  artists: [{ artist: { name: 'A' } }],
  tracks: [],
  ...over,
});

function deps(over: Partial<DetailsDeps> = {}): DetailsDeps {
  return {
    getReleaseDetails: async () => ({ genres: [], spotifyUrl: null, youtubeUrl: null, releaseGroupMbid: null }),
    getReleaseGroupGenres: async () => [],
    getReleaseGroupLinks: async () => ({ spotifyUrl: null, youtubeUrl: null }),
    ...over,
  };
}

test('uzupełnia gatunki (grupa wydań ma pierwszeństwo) i linki płyt z MusicBrainz bez gatunków', async () => {
  const id = addAlbum(db, mbAlbum('r1'));
  const progress: [number, number][] = [];
  const report = await fillMissingDetails(
    db,
    deps({
      getReleaseDetails: async (mbid) => ({
        genres: mbid === 'r1' ? ['pop'] : [],
        spotifyUrl: 'https://open.spotify.com/album/s',
        youtubeUrl: null,
        releaseGroupMbid: 'rg-r1',
      }),
      getReleaseGroupGenres: async (rg) => (rg === 'rg-r1' ? [{ name: 'soul', count: 2 }] : []),
    }),
    (done, total) => progress.push([done, total]),
  );
  expect(getAlbum(db, id)).toMatchObject({ genres: ['soul'], spotifyUrl: 'https://open.spotify.com/album/s' });
  expect(report).toMatchObject({ missing: 1, filled: 1, failed: 0 });
  expect(progress).toEqual([
    [0, 1],
    [1, 1],
  ]);
});

test('grupa bez gatunków – gatunki wydania, a bez nich pusta lista (sprawdzono)', async () => {
  const a = addAlbum(db, mbAlbum('r1'));
  const b = addAlbum(db, mbAlbum('r2'));
  await fillMissingDetails(
    db,
    deps({
      getReleaseDetails: async (mbid) => ({
        genres: mbid === 'r1' ? ['pop'] : [],
        spotifyUrl: null,
        youtubeUrl: null,
        releaseGroupMbid: null,
      }),
    }),
  );
  expect(getAlbum(db, a)?.genres).toEqual(['pop']);
  expect(getAlbum(db, b)?.genres).toEqual([]);
});

test('pomija płyty ręczne i już sprawdzone; nie nadpisuje istniejących linków nullem', async () => {
  addAlbum(db, { source: 'MANUAL', title: 'R', artists: [{ artist: { name: 'A' } }], tracks: [] });
  addAlbum(db, mbAlbum('done', { genres: ['rock'] }));
  const id = addAlbum(db, mbAlbum('r1', { youtubeUrl: 'https://music.youtube.com/x' }));
  const seen: string[] = [];
  await fillMissingDetails(
    db,
    deps({
      getReleaseDetails: async (mbid) => {
        seen.push(mbid);
        return { genres: ['jazz'], spotifyUrl: null, youtubeUrl: null, releaseGroupMbid: null };
      },
    }),
  );
  expect(seen).toEqual(['r1']);
  expect(getAlbum(db, id)).toMatchObject({ genres: ['jazz'], youtubeUrl: 'https://music.youtube.com/x' });
});

test('błąd jednej płyty nie zatrzymuje reszty, a ona zostaje do ponowienia', async () => {
  const bad = addAlbum(db, mbAlbum('bad'));
  const ok = addAlbum(db, mbAlbum('ok'));
  const report = await fillMissingDetails(
    db,
    deps({
      getReleaseDetails: async (mbid) => {
        if (mbid === 'bad') throw new Error('MusicBrainz: HTTP 503');
        return { genres: ['rock'], spotifyUrl: null, youtubeUrl: null, releaseGroupMbid: null };
      },
    }),
  );
  expect(getAlbum(db, bad)?.genres).toBeNull();
  expect(getAlbum(db, ok)?.genres).toEqual(['rock']);
  expect(report).toMatchObject({ missing: 2, filled: 1, failed: 1, lastError: 'MusicBrainz: HTTP 503' });
});

test('błąd gatunków grupy wydań = płyta nieuzupełniona (do ponowienia)', async () => {
  const id = addAlbum(db, mbAlbum('r1'));
  const report = await fillMissingDetails(
    db,
    deps({
      getReleaseGroupGenres: async () => {
        throw new Error('sieć');
      },
    }),
  );
  expect(getAlbum(db, id)?.genres).toBeNull();
  expect(report.failed).toBe(1);
});

test('płyta z gatunkami, ale bez linku – tylko linki z grupy wydań (np. z wydania cyfrowego)', async () => {
  const id = addAlbum(db, mbAlbum('r1', { genres: ['rock'] }));
  const getReleaseDetails = jest.fn();
  const report = await fillMissingDetails(
    db,
    deps({
      getReleaseDetails,
      getReleaseGroupLinks: async (rg) =>
        rg === 'rg-r1'
          ? { spotifyUrl: 'https://open.spotify.com/album/s', youtubeUrl: null }
          : { spotifyUrl: null, youtubeUrl: null },
    }),
  );
  expect(getReleaseDetails).not.toHaveBeenCalled();
  expect(getAlbum(db, id)).toMatchObject({ genres: ['rock'], spotifyUrl: 'https://open.spotify.com/album/s' });
  expect(report).toMatchObject({ missing: 1, filled: 1 });
});

test('nowa płyta: gdy wydanie nie ma linku, sprawdzana jest grupa wydań', async () => {
  const id = addAlbum(db, mbAlbum('r1'));
  await fillMissingDetails(
    db,
    deps({
      getReleaseGroupLinks: async () => ({ spotifyUrl: null, youtubeUrl: 'https://music.youtube.com/y' }),
    }),
  );
  expect(getAlbum(db, id)).toMatchObject({ genres: [], youtubeUrl: 'https://music.youtube.com/y' });
});

test('płyta z gatunkami, a grupa też bez linków – bez błędu i bez zmian', async () => {
  const id = addAlbum(db, mbAlbum('r1', { genres: ['rock'] }));
  const report = await fillMissingDetails(db, deps());
  expect(report).toMatchObject({ missing: 1, filled: 0, failed: 0 });
  expect(getAlbum(db, id)).toMatchObject({ genres: ['rock'], spotifyUrl: null });
});

describe('detailsFillMessage', () => {
  test('nic do zrobienia', () => {
    expect(detailsFillMessage({ missing: 0, filled: 0, failed: 0, lastError: null })).toBe(
      'Wszystkie płyty z MusicBrainz mają już sprawdzone gatunki i linki.',
    );
  });
  test('z błędami', () => {
    expect(detailsFillMessage({ missing: 3, filled: 2, failed: 1, lastError: 'x' })).toBe(
      'Uzupełnione płyty: 2. Nie udało się: 1 (x).',
    );
  });
});
